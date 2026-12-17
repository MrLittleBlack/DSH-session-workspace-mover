/**
 * Host half of the conversation workspace mover.
 *
 * Workspace membership follows a Session's immutable header cwd, and DSH has
 * no API to rewrite that header. A move therefore copies the complete Session
 * log into a new Session whose header cwd is the target Workspace, attaches it
 * there, and archives the source. If the source was grouped, it remains in its
 * previous Workspace's archived list. The UI route and the agent tool share
 * this one operation.
 */

import { randomUUID } from 'node:crypto'
import { readFile, readdir, rm } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

const INFO_PATH = '/api/session-mover/info'
const MOVE_PATH = '/api/session-mover/move'
const DELETE_PATH = '/api/session-mover/delete'
const CLEANUP_PATH = '/api/session-mover/cleanup'
const CLEANUP_DELETE_PATH = '/api/session-mover/cleanup-delete'
const TOOL_NAME = 'move_session'
const DELETE_TOOL_NAME = 'delete_session'
const UNSUPPORTED_ORIGINS = new Set(['subagent', 'side'])
const ATTACHMENT_ID_PATTERN = /^sha256:([0-9a-f]{64})$/

export const inject = [
  'connection',
  'sessionQuery',
  'sessionData',
  'agents',
  'workspaceRegistry',
  'sessionPersistence',
  'tools',
]

/** Walk event payloads and collect image/file attachment references by kind. */
function collectAttachmentRefs(value, images, files) {
  if (Array.isArray(value)) {
    for (const item of value) collectAttachmentRefs(item, images, files)
    return
  }
  if (value === null || typeof value !== 'object') return
  const attachment = value.attachment
  if (value.type === 'image' && attachment !== null && typeof attachment === 'object'
    && typeof attachment.attachmentId === 'string'
    && ATTACHMENT_ID_PATTERN.test(attachment.attachmentId)) {
    images.set(attachment.attachmentId, attachment)
  } else if (value.type === 'file' && attachment !== null && typeof attachment === 'object'
    && typeof attachment.attachmentId === 'string'
    && ATTACHMENT_ID_PATTERN.test(attachment.attachmentId)) {
    files.set(attachment.attachmentId, attachment)
  }
  for (const child of Object.values(value)) collectAttachmentRefs(child, images, files)
}

/** Decode a JSONL session file without semantic validation, for corrupt-session reference scans. */
async function rawJsonlEvents(snapshot) {
  const location = snapshot?.location
  if (location === undefined || location.kind !== 'jsonl') return { complete: false, events: [] }
  let bytes
  try {
    bytes = await readFile(location.path)
  } catch {
    return { complete: false, events: [] }
  }
  let text
  try {
    text = zstdDecompressSync(bytes).toString('utf8')
  } catch {
    text = bytes.toString('utf8')
  }
  const events = []
  let complete = true
  for (const line of text.split(/\r?\n/)) {
    if (line === '') continue
    let record
    try {
      record = JSON.parse(line)
    } catch {
      complete = false
      continue
    }
    if (record !== null && typeof record === 'object'
      && typeof record.type === 'string' && typeof record.seq === 'number') {
      events.push(record)
    }
  }
  return { complete, events }
}

/** Text blocks of a stored user/assistant message, without attachment bodies. */
function messageText(message) {
  const content = message?.content
  if (typeof content === 'string') return content.replace(/\s+/g, ' ').trim()
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block !== null && typeof block === 'object'
      && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

/** A one-line preview that is safe to show in a compact list. */
function previewText(text, maxLength = 120) {
  if (typeof text !== 'string' || text === '') return ''
  return text.length > maxLength ? text.slice(0, maxLength - 1) + '…' : text
}

/** Latest session/title event title, if any. */
function sessionTitleFromEvents(events) {
  let title = null
  for (const event of events) {
    if (event?.type === 'session/title' && typeof event.data?.title === 'string') {
      title = event.data.title
    }
  }
  return title
}

/**
 * Replay DSH's durable agent-inbox projection so a session with queued input
 * is not mistaken for an abandoned one-message conversation.
 */
function foldInboxState(events) {
  const queues = { 'next-turn': [], 'next-step': [] }
  const claim = { pending: [], interrupted: [] }
  for (const event of events) {
    if (event.type === 'agent/inbox/spliced') {
      const data = event.data
      const target = data?.target
      const queue = target === 'next-turn' || target === 'next-step' ? queues[target] : undefined
      if (queue === undefined) return { queues, claim, valid: false }
      const start = data.start
      const removedCount = data.removedCount ?? 0
      const inserted = Array.isArray(data.inserted) ? data.inserted : undefined
      if (!Number.isSafeInteger(start) || start < 0 || start > queue.length
        || !Number.isSafeInteger(removedCount) || removedCount < 0
        || start + removedCount > queue.length
        || inserted === undefined
        || inserted.some(message => message === null || typeof message !== 'object'
          || typeof message.id !== 'string')) {
        return { queues, claim, valid: false }
      }
      const removed = queue.splice(start, removedCount, ...inserted)
      if (removed.length === 0) continue
      if (data.outcome !== 'canceled') {
        claim.pending.push(...removed)
      } else {
        const discarded = new Set(removed.map(message => message.id))
        for (const message of inserted) discarded.delete(message.id)
        const keep = message => !discarded.has(message.id)
        claim.pending = claim.pending.filter(keep)
        claim.interrupted = claim.interrupted.filter(keep)
      }
    } else if (event.type === 'step/start') {
      if (claim.pending.length > 0) claim.pending = []
    } else if (event.type === 'turn/end') {
      if (claim.pending.length > 0 || claim.interrupted.length > 0) {
        claim.interrupted = event.data?.reason?.kind === 'interrupted' ? claim.pending : []
        claim.pending = []
      }
    } else if (event.type === 'session/end-seed') {
      if (event.data?.inherited === true) {
        claim.pending = []
        claim.interrupted = []
      }
    }
  }
  return { queues, claim, valid: true }
}

/**
 * Return details when a Session is a single user-aborted first turn with no
 * completed assistant reply, no tool work, and no later continuation.
 */
function analyzeAbandonedSession(events) {
  let turnStart
  let turnEnd
  let turnStarts = 0
  let turnEnds = 0
  let toolCalls = 0
  const userMessages = []
  const assistantMessages = []
  for (const event of events) {
    if (event.type === 'turn/start') {
      turnStarts += 1
      turnStart = event
    } else if (event.type === 'turn/end') {
      turnEnds += 1
      turnEnd = event
    } else if (event.type === 'tool/call') {
      toolCalls += 1
    } else if (event.type === 'user/message') {
      if (event.data?.source?.kind === 'user') userMessages.push(event)
    } else if (event.type === 'assistant/message') {
      assistantMessages.push(event)
    }
  }
  if (turnStarts !== 1 || turnEnds !== 1 || toolCalls !== 0) return null
  if (userMessages.length !== 1) return null
  if (turnStart?.data?.turn !== 1 || turnEnd?.data?.turn !== 1) return null
  if (assistantMessages.some(event => event.data?.interrupted !== true)) return null
  const reason = turnEnd?.data?.reason
  if (reason?.kind !== 'aborted' || reason?.reason?.kind !== 'user') return null
  const userMessage = userMessages[0]
  const endSeq = turnEnd.seq
  if (typeof endSeq !== 'number') return null
  if (typeof userMessage.seq === 'number' && userMessage.seq > endSeq) return null
  const inbox = foldInboxState(events)
  if (!inbox.valid
    || inbox.queues['next-turn'].length > 0
    || inbox.queues['next-step'].length > 0
    || inbox.claim.pending.length > 0
    || inbox.claim.interrupted.length > 0) return null
  for (const event of events) {
    if (typeof event.seq !== 'number' || event.seq <= endSeq) continue
    if (event.type === 'agent/inbox/spliced') return null
    if (event.type === 'user/message' && event.data?.source?.kind === 'user') return null
  }
  return {
    title: sessionTitleFromEvents(events),
    preview: previewText(messageText(userMessage.data)),
    partialReply: assistantMessages.length > 0,
    endedAt: turnEnd.time ?? null,
  }
}

/** Derive DSH_HOME from a JSONL session file path when the store uses the shipped layout. */
function dshHomeFromSessionFile(filePath) {
  const sessionDir = dirname(filePath)
  const sessionsRoot = resolve(sessionDir, '..', '..')
  if (basename(sessionsRoot) === 'sessions') return resolve(sessionsRoot, '..')
  return undefined
}

/** DSH_HOME implied by an image attachment object path. */
function dshHomeFromImagePath(imagePath) {
  return resolve(dirname(imagePath), '..', '..', '..', '..')
}

/** A failure with a stable code the browser and the agent can distinguish. */
class MoverError extends Error {
  /**
   * @param {string} code - stable failure classification.
   * @param {string} message - actionable description.
   * @param {Record<string, unknown>} details - structured failure context.
   */
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'SessionMoverError'
    this.code = code
    this.details = details
  }
}

/** Whether an error means the requested Session is absent, rather than unreadable. */
function isMissingSession(error) {
  return error instanceof Error && (
    error.name === 'SessionPersistenceNotFoundError'
    || error.name === 'WorkspaceUnknownSessionError'
    || error.code === 'SESSION_QUERY_SESSION_NOT_FOUND'
  )
}

/** Convert an arbitrary thrown value into the fixed error response shape. */
function errorPayload(error) {
  if (error instanceof MoverError) {
    return { code: error.code, message: error.message, details: error.details }
  }
  if (isMissingSession(error)) {
    return { code: 'session_not_found', message: error.message, details: {} }
  }
  if (error instanceof Error && error.name === 'WorkspaceActiveSessionError') {
    return {
      code: 'session_active',
      message: error.message,
      details: { activity: Array.isArray(error.activity) ? error.activity.map(entry => ({ kind: entry.kind })) : [] },
    }
  }
  const message = error instanceof Error ? error.message : String(error)
  return { code: 'failed', message, details: {} }
}

/** A JSON response the browser reads whether the operation succeeded or not. */
function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

/**
 * Register the Host routes and the matching agent tool.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host context.
 */
export function apply(ctx) {
  const busy = new Set()

  /** Resolve a target Workspace from an id, title, or exact path. */
  const resolveWorkspace = (reference) => {
    if (typeof reference !== 'string' || reference.trim() === '') {
      throw new MoverError('bad_request', 'workspaceId must be a non-empty string')
    }
    const direct = ctx.workspaceRegistry.get(reference)
    if (direct !== undefined) return direct
    const matches = ctx.workspaceRegistry.list().filter(workspace =>
      workspace.title === reference || workspace.path === reference)
    if (matches.length === 1) return matches[0]
    if (matches.length > 1) {
      throw new MoverError('ambiguous_workspace', `workspace '${reference}' matches more than one Workspace`, {
        workspaceIds: matches.map(workspace => workspace.id),
      })
    }
    throw new MoverError('target_not_found', `workspace '${reference}' does not exist`)
  }

  /** Read the conversation's current placement and the possible destinations. */
  const describeSession = async (sessionId, signal) => {
    if (typeof sessionId !== 'string' || sessionId.trim() === '') {
      throw new MoverError('bad_request', 'sessionId must be a non-empty string')
    }
    const live = ctx.get('sessions')?.get(sessionId)
    let stored
    try {
      stored = await ctx.sessionPersistence.stat(sessionId, { signal })
    } catch (error) {
      if (live === undefined) throw error
    }
    const header = live?.header ?? stored?.header
    if (header === undefined) {
      throw new MoverError('session_not_found', `session '${sessionId}' does not exist`)
    }
    let title = null
    let readable = true
    try {
      const observation = await ctx.sessionQuery.readTitleSnapshot(sessionId, signal)
      title = observation.title?.title ?? null
    } catch (error) {
      if (signal?.aborted) throw error
      readable = false
    }
    const workspaces = ctx.workspaceRegistry.list()
    const current = workspaces.find(workspace => workspace.sessionIds.includes(sessionId))
    const activity = await ctx.waterfall(
      'workspace/session-activity',
      { sessionId },
      () => Promise.resolve([]),
    )
    const targets = await Promise.all(workspaces
      .filter(workspace => workspace.id !== current?.id)
      .map(async (workspace) => ({
        workspaceId: workspace.id,
        title: workspace.title,
        path: workspace.path,
        status: await workspace.status(),
      })))
    return {
      sessionId,
      title,
      readable,
      origin: header.origin ?? null,
      supported: !UNSUPPORTED_ORIGINS.has(header.origin),
      archived: ctx.workspaceRegistry.archivedSessionIds.includes(sessionId),
      activity: activity.map(entry => ({ kind: entry.kind })),
      currentWorkspace: current === undefined ? null : {
        workspaceId: current.id,
        title: current.title,
        path: current.path,
      },
      workspaces: targets,
    }
  }

  /** Hide a newly created copy when the move cannot finish. */
  const hideCopy = async (sessionId, workspace) => {
    try {
      await workspace.detachSession(sessionId)
    } catch (error) {
      ctx.logger.warn(`session-mover: could not detach failed copy '${sessionId}': ${String(error)}`)
    }
    try {
      await ctx.workspaceRegistry.archiveSession(sessionId)
    } catch (error) {
      ctx.logger.warn(`session-mover: could not archive failed copy '${sessionId}': ${String(error)}`)
    }
  }

  /** The one move operation shared by the browser route and the agent tool. */
  const moveSession = async (sessionId, workspaceId, signal) => {
    if (typeof sessionId !== 'string' || sessionId.trim() === '') {
      throw new MoverError('bad_request', 'sessionId must be a non-empty string')
    }
    if (busy.has(sessionId)) {
      throw new MoverError('busy', `session '${sessionId}' is already being moved`)
    }
    busy.add(sessionId)
    try {
      const target = resolveWorkspace(workspaceId)
      if (await target.status() !== 'ok') {
        throw new MoverError('target_missing', `the directory of workspace '${target.title}' is missing`)
      }
      signal.throwIfAborted()
      const activity = await ctx.waterfall(
        'workspace/session-activity',
        { sessionId },
        () => Promise.resolve([]),
      )
      if (activity.length > 0) {
        throw new MoverError(
          'session_active',
          `session '${sessionId}' is active (${activity.map(entry => entry.kind).join(', ')})`,
          { activity: activity.map(entry => ({ kind: entry.kind })) },
        )
      }
      signal.throwIfAborted()

      let source
      try {
        source = await ctx.sessionQuery.readSession(sessionId)
      } catch (error) {
        if (isMissingSession(error)) {
          throw new MoverError('session_not_found', `session '${sessionId}' does not exist`)
        }
        throw error
      }
      const header = source.session
      if (UNSUPPORTED_ORIGINS.has(header.origin)) {
        throw new MoverError('unsupported_origin', `session '${sessionId}' is a ${header.origin} conversation`)
      }
      const current = ctx.workspaceRegistry.list().find(workspace => workspace.sessionIds.includes(sessionId))
      if (current?.id === target.id) {
        throw new MoverError('same_workspace', `session '${sessionId}' is already in workspace '${target.title}'`)
      }

      const newId = `session-${randomUUID()}`
      const newHeader = {
        version: header.version,
        id: newId,
        createdAt: header.createdAt,
        cwd: target.path,
        isSeeded: false,
        ...(header.parentSession === undefined ? {} : { parentSession: header.parentSession }),
        ...(header.origin === undefined ? {} : { origin: header.origin }),
        ...(header.delegationDepth === undefined ? {} : { delegationDepth: header.delegationDepth }),
        ...(header.agentPreset === undefined ? {} : { agentPreset: header.agentPreset }),
      }
      // The V4 storage format validates that current-generation upload delivery
      // markers name the Session that owns the log. Copied markers still name
      // the source Session, so rewrite them for the new identity. An unseeded
      // copy must not retain inherited end-seed markers either; those belong to
      // the source's fork lineage and the copy is a standalone conversation.
      const copyEvents = source.events.map((event) => {
        if (event.type === 'session-log-deepseek/delivery-accepted'
          && event.data !== null && typeof event.data === 'object'
          && typeof event.data.sessionId === 'string') {
          return { ...event, data: { ...event.data, sessionId: newId } }
        }
        if (event.type === 'session/end-seed'
          && event.data !== null && typeof event.data === 'object'
          && event.data.inherited === true) {
          const { inherited: _inherited, ...data } = event.data
          return { ...event, data }
        }
        return event
      })
      const data = await ctx.sessionData.create(newHeader, { seed: copyEvents, signal })
      let handle
      try {
        handle = await ctx.agents.createFromData(data, { mode: 'create', signal })
        await handle.dispose()
      } catch (error) {
        await data.close().catch(() => {})
        throw error
      }
      try {
        // Never archive the source until the stored copy is known to replay
        // and pass the persistence backend's format checks.
        await ctx.sessionQuery.readSession(newId)
      } catch (error) {
        await hideCopy(newId, target)
        throw new MoverError('copy_validation_failed', `created session '${newId}' did not pass validation: ${String(error)}`)
      }
      try {
        await target.attachSession(newId)
      } catch (error) {
        await hideCopy(newId, target)
        throw error
      }
      const wasArchived = ctx.workspaceRegistry.archivedSessionIds.includes(sessionId)
      if (wasArchived) {
        try {
          await ctx.workspaceRegistry.archiveSession(newId)
        } catch (error) {
          await hideCopy(newId, target)
          throw error
        }
      }
      if (!wasArchived) {
        try {
          await ctx.workspaceRegistry.archiveSession(sessionId)
        } catch (error) {
          await hideCopy(newId, target)
          throw error
        }
      }
      return {
        newSessionId: newId,
        sourceSessionId: sessionId,
        workspaceId: target.id,
        workspaceTitle: target.title,
        previousWorkspaceId: current?.id ?? null,
        previousWorkspaceTitle: current?.title ?? null,
        archivedSource: true,
        targetArchived: wasArchived,
        warning: null,
      }
    } finally {
      busy.delete(sessionId)
    }
  }

  /** Read the first frame of the optional auto-resume view stream. */
  const firstAutoResumeView = async (service, signal) => {
    const controller = new AbortController()
    const abort = () => controller.abort()
    signal?.addEventListener('abort', abort, { once: true })
    try {
      const iterator = service.watch(controller.signal)[Symbol.asyncIterator]()
      const first = await iterator.next()
      controller.abort()
      await iterator.return?.()
      return first.done ? undefined : first.value
    } finally {
      signal?.removeEventListener('abort', abort)
      controller.abort()
    }
  }

  /** Reject an auto-resume in progress and clear any pending recovery item. */
  const prepareAutoResume = async (sessionId) => {
    const service = ctx.get('sessionAutoResume')
    if (service === undefined) return
    let item
    try {
      const view = await firstAutoResumeView(service)
      item = view?.items?.find(entry => entry.sessionId === sessionId)
    } catch (error) {
      ctx.logger.warn(`session-mover: could not inspect auto-resume state: ${String(error)}`)
    }
    if (item !== undefined && (item.status === 'queued' || item.status === 'resuming')) {
      throw new MoverError('session_resuming', `session '${sessionId}' is being restored by automatic resume`)
    }
    try {
      service.decide({ resume: [], dismiss: [sessionId] })
    } catch (error) {
      ctx.logger.warn(`session-mover: could not dismiss auto-resume item: ${String(error)}`)
    }
  }

  /** Delete any auto-resume marker still stored for the Session. */
  const clearAutoResumeMarker = async (sessionId, warnings) => {
    const domain = ctx.get('storageDomain')?.get?.('session_auto_resume')
    if (domain === undefined) return
    try {
      await domain.table('running').delete(sessionId)
    } catch (error) {
      warnings.push(`auto-resume marker: ${String(error)}`)
    }
  }

  /** Remove every scheduled task whose delivery target is this Session. */
  const deleteScheduledTasks = async (sessionId, signal) => {
    const schedule = ctx.get('schedule')
    if (schedule === undefined) return 0
    const tasks = []
    let offset = 0
    for (;;) {
      const page = await schedule.list({ limit: 500, offset })
      tasks.push(...page.items)
      offset += page.items.length
      if (page.items.length === 0 || offset >= page.total) break
    }
    let deleted = 0
    for (const task of tasks) {
      const target = task.target
      if (target === undefined
        || (target.kind !== 'session' && target.kind !== 'new_once')
        || target.sessionId !== sessionId) continue
      let result
      try {
        result = await schedule.edit({
          id: task.id,
          action: 'delete',
          expectedUpdatedAt: task.updatedAt ?? null,
        }, undefined, signal)
      } catch (error) {
        throw new MoverError('schedule_cleanup_failed', `could not delete scheduled task '${task.id}': ${String(error)}`)
      }
      if (result?.deleted === true) {
        deleted += 1
        continue
      }
      if (result?.code === 'schedule_not_found') continue
      if (result?.code === 'schedule_conflict') {
        let current
        try {
          current = await schedule.view({ id: task.id })
        } catch (error) {
          throw new MoverError('schedule_cleanup_failed', `could not re-read scheduled task '${task.id}': ${String(error)}`)
        }
        if (current?.code === 'schedule_not_found') continue
        let retry
        try {
          retry = await schedule.edit({
            id: task.id,
            action: 'delete',
            expectedUpdatedAt: current?.updatedAt ?? null,
          }, undefined, signal)
        } catch (error) {
          throw new MoverError('schedule_cleanup_failed', `could not delete scheduled task '${task.id}': ${String(error)}`)
        }
        if (retry?.deleted === true) {
          deleted += 1
          continue
        }
        if (retry?.code === 'schedule_not_found') continue
      }
      throw new MoverError('schedule_cleanup_failed', `could not delete scheduled task '${task.id}'`)
    }
    return deleted
  }

  /**
   * Locate the live Agent lifecycle effect owned by the Session controller.
   * DSH exposes no public per-Agent disposer, so this guarded lookup targets
   * the exact effect label and refuses when the path is unavailable.
   */
  const findLiveLifecycleEffect = (sessionId) => {
    const sessionController = ctx.get('sessionController')
    const agentController = sessionController?.agents
    const fiber = agentController?.ctx?.fiber
    const disposables = fiber?._disposables
    if (disposables === undefined) return undefined
    const label = `agentLoop.lifecycle(${sessionId})`
    for (const wrapper of disposables) {
      for (const symbol of Object.getOwnPropertySymbols(wrapper)) {
        const meta = wrapper[symbol]
        if (meta !== null && typeof meta === 'object' && meta.label === label) return wrapper
      }
    }
    return undefined
  }

  /** Tear down a live ordinary Session through its Agent lifecycle effect. */
  const disposeLiveSession = async (sessionId) => {
    const sessions = ctx.get('sessions')
    if (sessions?.get(sessionId) === undefined && ctx.agents.get(sessionId) === undefined) return false
    const dispose = findLiveLifecycleEffect(sessionId)
    if (dispose === undefined) {
      throw new MoverError('session_live', `session '${sessionId}' is live and its Agent lifecycle could not be located; restart DSH and try again`)
    }
    try {
      await dispose()
    } catch (error) {
      throw new MoverError('session_live', `could not stop the live session '${sessionId}': ${String(error)}`)
    }
    if (sessions?.get(sessionId) !== undefined || ctx.agents.get(sessionId) !== undefined) {
      throw new MoverError('session_live', `session '${sessionId}' is still live after shutdown; restart DSH and try again`)
    }
    return true
  }

  /** Remove Workspace, archive, and pin references to the Session. */
  const removeWorkspaceReferences = async (sessionId) => {
    try {
      for (const workspace of ctx.workspaceRegistry.list()) {
        if (workspace.sessionIds.includes(sessionId)) await workspace.detachSession(sessionId)
      }
      await ctx.workspaceRegistry.unarchiveSession(sessionId)
      await ctx.workspaceRegistry.unpinSession(sessionId)
    } catch (error) {
      throw new MoverError('workspace_reference_failed', `could not remove Workspace references for '${sessionId}': ${String(error)}`)
    }
  }

  /** Read a Session's attachment references through the query path, falling back to raw JSONL. */
  const readSessionAttachmentRefs = async (sessionId, signal) => {
    const images = new Map()
    const files = new Map()
    try {
      const snapshot = await ctx.sessionQuery.readSession(sessionId)
      for (const event of snapshot.events) collectAttachmentRefs(event.data, images, files)
      return { images, files, complete: true }
    } catch (error) {
      if (signal?.aborted) throw error
    }
    let stored
    try {
      stored = await ctx.sessionPersistence.stat(sessionId, { signal })
    } catch (error) {
      if (signal?.aborted) throw error
      return { images, files, complete: false }
    }
    // A live Session that was never materialized has no durable events or
    // attachments; its shutdown already discarded the in-memory log.
    if (stored === undefined) return { images, files, complete: true }
    const raw = await rawJsonlEvents(stored)
    for (const event of raw.events) collectAttachmentRefs(event.data, images, files)
    return { images, files, complete: raw.complete }
  }

  /** Collect attachments still referenced by every other Session. */
  const collectOtherAttachmentRefs = async (targetId, signal) => {
    const images = new Set()
    const files = new Set()
    let records
    try {
      records = await ctx.sessionQuery.listSessions(signal)
    } catch (error) {
      if (signal?.aborted) throw error
      return { images, files, complete: false }
    }
    for (const record of records) {
      if (record.header.id === targetId) continue
      signal?.throwIfAborted()
      const refs = await readSessionAttachmentRefs(record.header.id, signal)
      if (!refs.complete) return { images, files, complete: false }
      for (const id of refs.images.keys()) images.add(id)
      for (const id of refs.files.keys()) files.add(id)
    }
    return { images, files, complete: true }
  }

  /** Collect uploads staged in live composers, which are absent from committed logs. */
  const collectStagedAttachmentRefs = (sessions) => {
    const images = new Map()
    const files = new Map()
    const fileUploads = ctx.get('fileUploads')
    if (fileUploads === undefined) return { images, files, complete: true }
    const stagedFiles = fileUploads.stagedFiles
    if (!(stagedFiles instanceof WeakMap)) return { images, files, complete: false }
    for (const session of sessions) {
      const staged = stagedFiles.get(session)
      if (!(staged instanceof Map)) continue
      for (const upload of staged.values()) {
        const attachment = upload?.attachment
        if (attachment === null || typeof attachment !== 'object'
          || typeof attachment.attachmentId !== 'string'
          || !ATTACHMENT_ID_PATTERN.test(attachment.attachmentId)) continue
        if (upload.type === 'image') images.set(attachment.attachmentId, attachment)
        else if (upload.type === 'file') files.set(attachment.attachmentId, attachment)
      }
    }
    return { images, files, complete: true }
  }

  /** Delete attachment objects referenced only by the deleted Session. */
  const deleteUnreferencedAttachments = async (targetRefs, otherRefs, signal) => {
    const attachments = ctx.get('attachments')
    if (attachments === undefined) {
      return { images: 0, files: 0, skipped: true, warnings: ['attachments: service unavailable'] }
    }
    let images = 0
    let files = 0
    let firstImageHome
    const warnings = []
    for (const [id, ref] of targetRefs.images) {
      if (otherRefs.images.has(id)) continue
      signal?.throwIfAborted()
      let hostPath
      try {
        hostPath = attachments.imageHostPath(ref)
      } catch (error) {
        warnings.push(`image ${id}: ${String(error)}`)
        continue
      }
      if (typeof hostPath !== 'string' || hostPath === '') {
        warnings.push(`image ${id}: no host path`)
        continue
      }
      if (firstImageHome === undefined) firstImageHome = dshHomeFromImagePath(hostPath)
      try {
        await rm(hostPath, { force: true, maxRetries: 3, retryDelay: 100 })
        images += 1
      } catch (error) {
        warnings.push(`image ${id}: ${String(error)}`)
      }
    }
    for (const [id, ref] of targetRefs.files) {
      if (otherRefs.files.has(id)) continue
      signal?.throwIfAborted()
      let aliasPath
      try {
        aliasPath = attachments.fileHostPath(ref)
      } catch (error) {
        warnings.push(`file ${id}: ${String(error)}`)
        continue
      }
      if (typeof aliasPath !== 'string' || aliasPath === '') {
        warnings.push(`file ${id}: no host path`)
        continue
      }
      const digest = ATTACHMENT_ID_PATTERN.exec(id)?.[1]
      if (digest === undefined) {
        warnings.push(`file ${id}: invalid attachment reference`)
        continue
      }
      const root = resolve(dirname(aliasPath), '..', '..', '..')
      try {
        await rm(join(root, 'file-objects', digest.slice(0, 2), digest), { force: true, maxRetries: 3, retryDelay: 100 })
        await rm(join(root, 'files', digest.slice(0, 2), digest), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
        files += 1
      } catch (error) {
        warnings.push(`file ${id}: ${String(error)}`)
      }
    }
    if (images > 0 && firstImageHome !== undefined) {
      try {
        await rm(join(firstImageHome, 'cache', 'attachments', 'request-images'), {
          recursive: true, force: true, maxRetries: 3, retryDelay: 100,
        })
      } catch (error) {
        warnings.push(`request-image cache: ${String(error)}`)
      }
    }
    return { images, files, skipped: false, warnings }
  }

  /** Delete projection-cache records and any invalid-record backups for this Session. */
  const deleteProjectionCache = async (sessionId, home, warnings) => {
    const domain = ctx.get('storageDomain')?.get?.('session_projcache')
    if (domain !== undefined) {
      try {
        await domain.table('sessions').delete(sessionId)
      } catch (error) {
        warnings.push(`projection cache record: ${String(error)}`)
      }
    }
    if (home === undefined) {
      warnings.push('projection-cache backup files: DSH home is unknown')
      return
    }
    const dir = join(home, 'storages', 'session_projcache', 'sessions')
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch (error) {
      if (error?.code === 'ENOENT') return
      warnings.push(`projection-cache directory: ${String(error)}`)
      return
    }
    for (const entry of entries) {
      if (entry.name !== `${sessionId}.json` && !entry.name.startsWith(`${sessionId}.json.bak.`)) continue
      try {
        await rm(join(dir, entry.name), { recursive: entry.isDirectory(), force: true, maxRetries: 3, retryDelay: 100 })
      } catch (error) {
        warnings.push(`projection-cache file ${entry.name}: ${String(error)}`)
      }
    }
  }

  /** Delete the Session-owned JSONL directory (all format generations). */
  const deleteSessionLog = async (snapshot) => {
    const location = snapshot?.location
    if (location === undefined) return false
    if (location.kind !== 'jsonl') {
      throw new MoverError('unsupported_persistence', `session persistence backend '${String(location.kind)}' cannot be deleted by this plugin`)
    }
    if (!/^session(\.v\d+)?\.jsonl(\.zstd)?$/.test(basename(location.path))) {
      throw new MoverError('unsupported_persistence', `unrecognized session log file '${location.path}'`)
    }
    const sessionDir = dirname(location.path)
    try {
      await rm(sessionDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
    } catch (error) {
      throw new MoverError('session_file_delete_failed', `could not delete session directory '${sessionDir}': ${String(error)}`)
    }
    return true
  }

  /** Delete session-specific backup directories named with this Session id. */
  const deleteBackups = async (sessionId, home) => {
    if (home === undefined) return { count: 0, warnings: ['backups: DSH home is unknown'] }
    const dir = join(home, 'backups')
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch (error) {
      if (error?.code === 'ENOENT') return { count: 0, warnings: [] }
      return { count: 0, warnings: [`backups directory: ${String(error)}`] }
    }
    let count = 0
    const warnings = []
    for (const entry of entries) {
      if (!entry.name.includes(sessionId)) continue
      try {
        await rm(join(dir, entry.name), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
        count += 1
      } catch (error) {
        warnings.push(`backup ${entry.name}: ${String(error)}`)
      }
    }
    return { count, warnings }
  }

  /** Permanently remove one Session and every local file/index reference this plugin knows. */
  const deleteSession = async (sessionId, signal) => {
    if (typeof sessionId !== 'string' || sessionId.trim() === '') {
      throw new MoverError('bad_request', 'sessionId must be a non-empty string')
    }
    if (busy.has(sessionId)) {
      throw new MoverError('busy', `session '${sessionId}' is already being processed`)
    }
    busy.add(sessionId)
    const warnings = []
    try {
      signal?.throwIfAborted()
      const live = ctx.get('sessions')?.get(sessionId)
      let stored
      try {
        stored = await ctx.sessionPersistence.stat(sessionId, { signal })
      } catch (error) {
        if (live === undefined) throw error
      }
      if (live === undefined && stored === undefined) {
        throw new MoverError('session_not_found', `session '${sessionId}' does not exist`)
      }
      if (stored?.location !== undefined && stored.location.kind !== 'jsonl') {
        throw new MoverError('unsupported_persistence', `session persistence backend '${String(stored.location.kind)}' cannot be deleted by this plugin`)
      }
      const home = (stored?.location?.kind === 'jsonl' ? dshHomeFromSessionFile(stored.location.path) : undefined)
        ?? (process.env.DSH_HOME || undefined)
      const targetStaged = collectStagedAttachmentRefs(live === undefined ? [] : [live])
      await prepareAutoResume(sessionId)
      let activityStopFailed = false
      try {
        await ctx.parallel('workspace/session-stop', { sessionId })
      } catch (error) {
        activityStopFailed = true
        warnings.push(`stop activity: ${String(error)}`)
        ctx.logger.warn(`session-mover: stopping activity for '${sessionId}' reported an error: ${String(error)}`)
      }
      await disposeLiveSession(sessionId)
      const targetRefs = await readSessionAttachmentRefs(sessionId, signal)
      for (const [id, ref] of targetStaged.images) targetRefs.images.set(id, ref)
      for (const [id, ref] of targetStaged.files) targetRefs.files.set(id, ref)
      targetRefs.complete = targetRefs.complete && targetStaged.complete
      let otherRefs = { images: new Set(), files: new Set(), complete: false }
      if (targetRefs.complete) otherRefs = await collectOtherAttachmentRefs(sessionId, signal)
      const otherStaged = collectStagedAttachmentRefs(ctx.get('sessions')?.list() ?? [])
      for (const id of otherStaged.images.keys()) otherRefs.images.add(id)
      for (const id of otherStaged.files.keys()) otherRefs.files.add(id)
      if (!otherStaged.complete) otherRefs.complete = false
      await removeWorkspaceReferences(sessionId)
      const scheduledTasks = await deleteScheduledTasks(sessionId, signal)
      const warningsBeforeAutoResume = warnings.length
      await clearAutoResumeMarker(sessionId, warnings)
      const autoResumeMarkerFailed = warnings.length > warningsBeforeAutoResume
      const warningsBeforeProjectionCache = warnings.length
      await deleteProjectionCache(sessionId, home, warnings)
      const projectionCacheFailed = warnings.length > warningsBeforeProjectionCache
      const deletedSessionLog = await deleteSessionLog(stored)
      const backups = await deleteBackups(sessionId, home)
      warnings.push(...backups.warnings)
      const backupsFailed = backups.warnings.length > 0
      let attachments
      if (targetRefs.complete && otherRefs.complete) {
        attachments = await deleteUnreferencedAttachments(targetRefs, otherRefs, signal)
        warnings.push(...attachments.warnings)
      } else {
        attachments = { images: 0, files: 0, skipped: true, warnings: [] }
        warnings.push('attachments were not removed because the Session log or another Session log could not be completely read')
      }
      const attachmentsIncomplete = attachments.skipped || attachments.warnings.length > 0
      return {
        deletedSessionId: sessionId,
        deletedSessionLog,
        deletedScheduledTasks: scheduledTasks,
        deletedBackups: backups.count,
        deletedImageAttachments: attachments.images,
        deletedFileAttachments: attachments.files,
        attachmentCleanupSkipped: attachments.skipped,
        attachmentsIncomplete,
        activityStopFailed,
        projectionCacheFailed,
        backupsFailed,
        autoResumeMarkerFailed,
        warnings,
      }
    } finally {
      busy.delete(sessionId)
    }
  }

  /** Find single-turn conversations the user aborted before any completed reply. */
  const findCleanupCandidates = async (signal) => {
    signal?.throwIfAborted()
    const records = await ctx.sessionQuery.listSessions(signal)
    const workspaces = ctx.workspaceRegistry.list()
    const workspaceBySession = new Map()
    for (const workspace of workspaces) {
      for (const id of workspace.sessionIds) workspaceBySession.set(id, workspace)
    }
    const archived = new Set(Array.isArray(ctx.workspaceRegistry.archivedSessionIds)
      ? ctx.workspaceRegistry.archivedSessionIds : [])
    const pinned = new Set(Array.isArray(ctx.workspaceRegistry.pinnedSessionIds)
      ? ctx.workspaceRegistry.pinnedSessionIds : [])
    const candidates = []
    let skipped = 0
    for (const record of records) {
      signal?.throwIfAborted()
      const header = record?.header
      if (header === undefined || UNSUPPORTED_ORIGINS.has(header.origin)) continue
      if (header.isSeeded === true) continue
      let eventRecords
      try {
        eventRecords = await ctx.sessionQuery.listEvents(header.id)
      } catch {
        skipped += 1
        continue
      }
      signal?.throwIfAborted()
      let turnStarts = 0
      let turnEnds = 0
      let toolCalls = 0
      let userMessages = 0
      for (const event of eventRecords) {
        if (event.type === 'turn/start') turnStarts += 1
        else if (event.type === 'turn/end') turnEnds += 1
        else if (event.type === 'tool/call') toolCalls += 1
        else if (event.type === 'user/message') userMessages += 1
      }
      if (turnStarts !== 1 || turnEnds !== 1 || toolCalls !== 0 || userMessages === 0) continue
      let snapshot
      try {
        snapshot = await ctx.sessionQuery.readSession(header.id)
      } catch {
        skipped += 1
        continue
      }
      signal?.throwIfAborted()
      const info = analyzeAbandonedSession(snapshot.events)
      if (info === null) continue
      let activity
      try {
        activity = await ctx.waterfall(
          'workspace/session-activity',
          { sessionId: header.id },
          () => Promise.resolve([]),
        )
      } catch {
        skipped += 1
        continue
      }
      if (!Array.isArray(activity) || activity.length > 0) continue
      const workspace = workspaceBySession.get(header.id)
      const snapshotHeader = snapshot.session ?? header
      candidates.push({
        sessionId: header.id,
        title: info.title,
        preview: info.preview,
        partialReply: info.partialReply,
        createdAt: snapshotHeader.createdAt ?? null,
        endedAt: info.endedAt,
        live: record.live === true,
        archived: archived.has(header.id),
        pinned: pinned.has(header.id),
        workspaceId: workspace?.id ?? null,
        workspaceTitle: workspace?.title ?? null,
      })
    }
    candidates.sort((left, right) => (right.createdAt ?? 0) - (left.createdAt ?? 0))
    return { candidates, scanned: records.length, skipped }
  }

  /** Re-check one Session immediately before a cleanup deletion. */
  const isCleanupCandidate = async (sessionId, signal) => {
    signal?.throwIfAborted()
    let snapshot
    try {
      snapshot = await ctx.sessionQuery.readSession(sessionId)
    } catch {
      return false
    }
    if (snapshot?.session !== undefined && UNSUPPORTED_ORIGINS.has(snapshot.session.origin)) return false
    if (snapshot?.session?.isSeeded === true) return false
    if (analyzeAbandonedSession(snapshot.events) === null) return false
    let activity
    try {
      activity = await ctx.waterfall(
        'workspace/session-activity',
        { sessionId },
        () => Promise.resolve([]),
      )
    } catch {
      return false
    }
    return Array.isArray(activity) && activity.length === 0
  }

  ctx.effect(() => ctx.connection.fetch.register({
    path: INFO_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const sessionId = new URL(request.url).searchParams.get('sessionId') ?? ''
        const value = await describeSession(sessionId, request.signal)
        return jsonResponse({ ok: true, value })
      } catch (error) {
        return jsonResponse({ ok: false, error: errorPayload(error) })
      }
    },
  }), 'session-mover: info route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: MOVE_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      let body
      try {
        body = await request.json()
      } catch {
        return jsonResponse({
          ok: false,
          error: { code: 'bad_request', message: 'request body must be JSON', details: {} },
        }, 400)
      }
      const sessionId = body && typeof body === 'object' ? body.sessionId : undefined
      const workspaceId = body && typeof body === 'object' ? body.workspaceId : undefined
      if (typeof sessionId !== 'string' || typeof workspaceId !== 'string') {
        return jsonResponse({
          ok: false,
          error: { code: 'bad_request', message: 'sessionId and workspaceId are required', details: {} },
        }, 400)
      }
      try {
        const value = await moveSession(sessionId, workspaceId, request.signal)
        return jsonResponse({ ok: true, value })
      } catch (error) {
        return jsonResponse({ ok: false, error: errorPayload(error) })
      }
    },
  }), 'session-mover: move route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: DELETE_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      let body
      try {
        body = await request.json()
      } catch {
        return jsonResponse({
          ok: false,
          error: { code: 'bad_request', message: 'request body must be JSON', details: {} },
        }, 400)
      }
      const sessionId = body && typeof body === 'object' ? body.sessionId : undefined
      if (typeof sessionId !== 'string' || sessionId.trim() === '') {
        return jsonResponse({
          ok: false,
          error: { code: 'bad_request', message: 'sessionId is required', details: {} },
        }, 400)
      }
      try {
        const value = await deleteSession(sessionId, request.signal)
        return jsonResponse({ ok: true, value })
      } catch (error) {
        return jsonResponse({ ok: false, error: errorPayload(error) })
      }
    },
  }), 'session-mover: delete route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: CLEANUP_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const value = await findCleanupCandidates(request.signal)
        return jsonResponse({ ok: true, value })
      } catch (error) {
        return jsonResponse({ ok: false, error: errorPayload(error) })
      }
    },
  }), 'session-mover: cleanup route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: CLEANUP_DELETE_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      let body
      try {
        body = await request.json()
      } catch {
        return jsonResponse({
          ok: false,
          error: { code: 'bad_request', message: 'request body must be JSON', details: {} },
        }, 400)
      }
      const sessionId = body && typeof body === 'object' ? body.sessionId : undefined
      const currentSessionId = body && typeof body === 'object' ? body.currentSessionId : undefined
      if (typeof sessionId !== 'string' || sessionId.trim() === '') {
        return jsonResponse({
          ok: false,
          error: { code: 'bad_request', message: 'sessionId is required', details: {} },
        }, 400)
      }
      try {
        if (typeof currentSessionId === 'string' && currentSessionId === sessionId) {
          throw new MoverError('cleanup_current', 'the currently open conversation cannot be cleaned up')
        }
        if (!(await isCleanupCandidate(sessionId, request.signal))) {
          throw new MoverError('cleanup_changed', `session '${sessionId}' no longer matches the cleanup criteria`)
        }
        const value = await deleteSession(sessionId, request.signal)
        return jsonResponse({ ok: true, value })
      } catch (error) {
        return jsonResponse({ ok: false, error: errorPayload(error) })
      }
    },
  }), 'session-mover: cleanup delete route')

  ctx.effect(() => ctx.tools.register({
    name: TOOL_NAME,
    description: 'Move an idle conversation (Session) into another Workspace. Creates a new Session with the source conversation’s complete history in the target Workspace and archives the source. A source that was grouped stays in its previous Workspace’s archived list. If the source was already archived before the move, the new copy is archived too. Do not call this on the current conversation; it must be idle. Subagent and side conversations are not supported.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        session_id: {
          type: 'string',
          description: 'The idle conversation ID to move. Do not pass the current conversation ID.',
        },
        workspace: {
          type: 'string',
          description: 'Target Workspace ID, exact title, or exact directory path.',
        },
      },
      required: ['session_id', 'workspace'],
    },
    host: 'independent',
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          new_session_id: { type: 'string' },
          source_session_id: { type: 'string' },
          workspace_id: { type: 'string' },
          workspace_title: { type: 'string' },
          previous_workspace_id: { type: 'string' },
          archived_source: { type: 'boolean' },
          warning: { type: 'string' },
        },
        required: [
          'new_session_id',
          'source_session_id',
          'workspace_id',
          'workspace_title',
          'previous_workspace_id',
          'archived_source',
          'warning',
        ],
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args, exec) {
      const sessionId = args && typeof args === 'object' ? args.session_id : undefined
      const workspaceRef = args && typeof args === 'object' ? args.workspace : undefined
      if (typeof sessionId !== 'string' || sessionId.trim() === '') {
        throw new Error('session_id must be a non-empty string')
      }
      if (typeof workspaceRef !== 'string' || workspaceRef.trim() === '') {
        throw new Error('workspace must be a non-empty string')
      }
      const target = resolveWorkspace(workspaceRef)
      const value = await moveSession(sessionId, target.id, exec.signal)
      return {
        new_session_id: value.newSessionId,
        source_session_id: value.sourceSessionId,
        workspace_id: value.workspaceId,
        workspace_title: value.workspaceTitle,
        previous_workspace_id: value.previousWorkspaceId ?? '',
        archived_source: value.archivedSource,
        archived_target: value.targetArchived,
        warning: value.warning ?? '',
      }
    },
  }), 'session-mover: tool')

  ctx.effect(() => ctx.tools.register({
    name: DELETE_TOOL_NAME,
    description: 'Permanently delete one conversation (Session) and its local DSH data. This is irreversible. It stops active work, removes the Session log, projection cache, scheduled tasks targeting it, Workspace/archive/pin references, unreferenced image/file attachments, and backup directories named with its ID. Do not call this on the current conversation. Files created in workspaces, subagent/child sessions, and logs already uploaded to DeepSeek are not deleted.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        session_id: {
          type: 'string',
          description: 'The conversation ID to delete permanently. Do not pass the current conversation ID.',
        },
      },
      required: ['session_id'],
    },
    host: 'independent',
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      const sessionId = args && typeof args === 'object' ? args.session_id : undefined
      if (typeof sessionId !== 'string' || sessionId.trim() === '') {
        throw new Error('session_id must be a non-empty string')
      }
      if (exec.agent !== undefined && exec.agent.id === sessionId) {
        throw new MoverError('current_session', 'the current conversation cannot delete itself; use the sidebar action instead')
      }
      const value = await deleteSession(sessionId, exec.signal)
      return JSON.stringify(value)
    },
  }), 'session-mover: delete tool')

}
