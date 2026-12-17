window.__ModuleLoader__.load({
  id: '@local/session-workspace-mover',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState, useSyncExternalStore } = React

    const NS = 'sessionMover'
    const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]'
    const RADIO_NAME = 'session-mover-target'

    const ZH = {
      menuMove: '迁移到工作区…',
      dialogTitle: '迁移对话',
      dialogClose: '关闭',
      dialogDescription: '将完整对话历史复制到目标工作区，并归档原对话。新对话会获得新的会话 ID。',
      dialogConversation: '对话',
      dialogCurrentLocationValue: '当前位置：{location}',
      dialogUngrouped: '未分组',
      dialogArchivedNote: '原对话已归档',
      dialogTarget: '目标工作区',
      dialogLoading: '正在加载工作区…',
      dialogNoWorkspaces: '没有可迁移到的其他工作区。请先在侧边栏添加一个工作区。',
      dialogMissingDir: '目录不存在',
      dialogCancel: '取消',
      dialogMove: '迁移',
      dialogMoving: '正在迁移…',
      dialogProgressLabel: '正在处理',
      dialogSuccessTitle: '迁移完成',
      dialogSuccessBody: '已迁移到「{title}」。',
      dialogSuccessHint: '原对话已归档；如果它原本属于某个工作区，会保留在该工作区的归档列表中。新对话使用新的会话 ID。',
      dialogSuccessHintArchived: '原对话已归档；如果它原本属于某个工作区，会保留在该工作区的归档列表中。新对话也已归档，可在目标工作区的归档列表中找到。新对话使用新的会话 ID。',
      dialogOpen: '打开新对话',
      dialogDone: '完成',
      dialogWarning: '迁移已完成，但有附加提示，请检查原对话的归档位置。',
      dialogRetry: '重试',
      dialogUntitled: '未命名',
      dialogReady: '请选择目标工作区。',
      dialogActiveNote: '对话正在运行或有活动任务（{activity}）。请先停止后再迁移。',
      dialogNoUsableWorkspaces: '没有可用的目标工作区目录。请恢复目录或添加新的工作区。',
      dialogOpening: '正在打开…',
      dialogRefreshFailed: '对话列表刷新失败；新对话可能尚未显示在侧边栏。',
      activityTurn: '运行中的回合',
      activitySubagent: '运行中的子代理',
      activityJob: '后台任务',
      activitySchedule: '定时任务',
      activitySeparator: '、',
      errorSessionNotFound: '找不到这个对话，可能已被删除。',
      errorTargetNotFound: '目标工作区不存在。',
      errorTargetMissing: '目标工作区的目录不存在，请先选择其他工作区。',
      errorSameWorkspace: '这个对话已经在所选工作区中。',
      errorSessionActive: '对话正在运行或有活动任务。请先停止它，再迁移。',
      errorSessionActiveWithActivity: '对话正在运行或有活动任务（{activity}），无法迁移。请先停止。',
      errorBusy: '这个对话正在迁移或删除中，请稍候。',
      errorUnsupportedOrigin: '子代理和侧边对话不能迁移。',
      errorUnreadableSource: '这个对话的日志无法读取，无法迁移。你可以用“永久删除…”清理它。',
      errorAmbiguousWorkspace: '这个工作区名称匹配了多个工作区，请改用工作区 ID 或完整路径。',
      errorNetwork: '无法连接到本地服务，请重试。',
      errorBadResponse: '本地服务返回了无法识别的响应。',
      errorOpenUnavailable: '无法打开新对话。请刷新侧边栏后手动选择它。',
      errorUnknown: '迁移失败，请重试。如果问题持续存在，请查看应用日志。',
      errorLoadUnknown: '加载对话信息失败，请重试。如果问题持续存在，请查看应用日志。',
      menuDelete: '永久删除…',
      deleteTitle: '永久删除对话',
      deleteDescription: '这会永久删除这个对话的本机数据，无法恢复。',
      deleteWarning: '将删除：会话日志、投影缓存、关联的定时任务、工作区/归档/固定引用、仅被该对话使用的图片和文件附件，以及名称中包含该会话 ID 的备份目录。正在运行的工作会先停止。已上传到 DeepSeek 的日志、工作区中创建的文件、其他子会话或分支对话不会被删除。',
      deleteActiveNote: '对话正在运行或有活动任务（{activity}）。删除前会先停止这些工作。',
      deleteCurrentNote: '这是当前打开的对话；删除后主视图会关闭。',
      deleteLoading: '正在加载对话信息…',
      deleteReady: '请确认永久删除。',
      deleteAcknowledge: '我已了解此操作不可恢复，并确认永久删除。',
      deleteConfirm: '永久删除',
      deleteDeleting: '正在删除…',
      deleteSuccessTitle: '已永久删除',
      deleteSuccessBody: '这个对话已被永久删除。',
      deleteSuccessStats: '删除的附件：{images} 张图片，{files} 个文件；定时任务：{tasks} 个；备份：{backups} 个。',
      deleteSuccessWarning: '部分关联数据未能清理，请查看应用日志。',
      deleteActivityWarning: '运行中的工作可能没有完全停止，请检查后台任务。',
      deleteProjectionCacheWarning: '部分投影缓存或缓存备份未能清理。',
      deleteBackupsWarning: '部分会话备份未能清理。',
      deleteAttachmentsWarning: '部分图片或文件附件未能清理。',
      deleteAutoResumeWarning: '自动恢复标记未能清理。',
      deleteRefreshFailed: '侧边栏列表刷新失败；已删除的对话可能暂时仍显示。',
      deleteResponseLost: '连接在删除请求后中断，但对话已不存在；删除已完成，详细清理统计不可用。',
      errorSessionLive: '这个对话仍在当前 DSH 进程中运行，无法安全删除。请重启 DSH 后再试。',
      errorSessionResuming: '这个对话正在被自动恢复，请稍后再试。',
      errorUnsupportedPersistence: '当前会话存储后端不支持永久删除（仅支持 JSONL 文件存储）。',
      errorWorkspaceReferenceFailed: '无法移除工作区、归档或固定引用，删除已中止；该对话可能已被停止，部分引用可能已移除。请重试。',
      errorScheduleCleanupFailed: '无法移除关联的定时任务，删除已中止；该对话可能已被停止，部分引用可能已移除。请重试。',
      errorSessionFileDeleteFailed: '无法删除会话日志文件，删除已中止；该对话可能已被停止，部分引用可能已移除。请检查文件是否被占用后重试。',
      errorCurrentSession: '当前对话不能通过这个工具删除自己；请使用侧边栏的永久删除操作。',
      errorDeleteUnknown: '删除失败，请重试。如果问题持续存在，请查看应用日志。',
      errorCopyValidationFailed: '新对话未能通过读取校验，迁移已取消，原对话未改动。',
      cleanupFooter: '清理空对话',
      cleanupTitle: '清理空对话',
      cleanupDescription: '只列出满足这些条件的对话：你只发了一条消息后手动中止；没有完成的 AI 回复；没有工具调用；没有后续消息或运行中的任务。当前打开的对话不会列出，从其他对话复制或继承的对话也不会列出。',
      cleanupLoading: '正在扫描对话…',
      cleanupEmpty: '没有符合条件的空对话。',
      cleanupWarning: '删除后会像“永久删除”一样清理会话日志、缓存、附件引用等，无法恢复。如果某个对话在停止前已经显示了部分 AI 回复，那部分回复也会一并删除；列表中的“AI 已部分回复”标签会标出这类对话。',
      cleanupSelectAll: '全选',
      cleanupClearAll: '取消全选',
      cleanupSelected: '已选择 {count} 个',
      cleanupDelete: '删除选中的 {count} 个对话',
      cleanupAcknowledge: '我已确认这些对话不再需要，删除后不可恢复。',
      cleanupDeleting: '正在删除 {done}/{total}…',
      cleanupSuccessTitle: '清理完成',
      cleanupSuccessBody: '已删除 {deleted} 个对话。',
      cleanupFailed: '有 {failed} 个对话删除失败：',
      cleanupRefreshFailed: '侧边栏列表刷新失败；列表可能仍显示已删除的对话。',
      cleanupSkipped: '有 {count} 个对话无法读取，已跳过。',
      cleanupArchived: '已归档',
      cleanupPinned: '已固定',
      cleanupPartialReply: 'AI 已部分回复',
      errorCleanupUnknown: '扫描对话失败，请重试。如果问题持续存在，请查看应用日志。',
      cleanupFound: '找到 {count} 个符合条件的对话。',
      cleanupPartialWarning: '部分已删除对话的关联数据未能完全清理：',
      cleanupPartialTitle: '部分完成',
      cleanupFailedTitle: '清理未完成',
      cleanupRescan: '重新扫描',
      errorCleanupCurrent: '当前打开的对话不能通过清理空对话删除。',
      errorCleanupChanged: '这个对话在扫描后发生了变化（不再符合空对话条件，或开始运行）；本次没有删除它。',
    }

    const EN = {
      menuMove: 'Move to workspace…',
      dialogTitle: 'Move conversation',
      dialogClose: 'Close',
      dialogDescription: 'Copies the complete conversation history into the target workspace and archives the original. The new conversation gets a new session ID.',
      dialogConversation: 'Conversation',
      dialogCurrentLocationValue: 'Current location: {location}',
      dialogUngrouped: 'Ungrouped',
      dialogArchivedNote: 'The original conversation is archived',
      dialogTarget: 'Target workspace',
      dialogLoading: 'Loading workspaces…',
      dialogNoWorkspaces: 'There is no other workspace to move to. Add a workspace from the sidebar first.',
      dialogMissingDir: 'Directory missing',
      dialogCancel: 'Cancel',
      dialogMove: 'Move',
      dialogMoving: 'Moving…',
      dialogProgressLabel: 'Working',
      dialogSuccessTitle: 'Moved',
      dialogSuccessBody: 'Moved to “{title}”.',
      dialogSuccessHint: 'The original is archived; if it was in a workspace, it stays in that workspace’s archived list. The new conversation uses a new session ID.',
      dialogSuccessHintArchived: 'The original is archived; if it was in a workspace, it stays in that workspace’s archived list. The new conversation is also archived and can be found in the target workspace’s archived list. The new conversation uses a new session ID.',
      dialogOpen: 'Open conversation',
      dialogDone: 'Done',
      dialogWarning: 'The move completed with an additional notice; check the original conversation’s archive location.',
      dialogRetry: 'Retry',
      dialogUntitled: 'Untitled',
      dialogReady: 'Choose a target workspace.',
      dialogActiveNote: 'The conversation is running or has active work ({activity}). Stop it first, then move it.',
      dialogNoUsableWorkspaces: 'No usable target workspace directory. Restore a directory or add a new workspace.',
      dialogOpening: 'Opening…',
      dialogRefreshFailed: 'The conversation list refresh failed; the new conversation may not appear in the sidebar yet.',
      activityTurn: 'running turn',
      activitySubagent: 'running subagent',
      activityJob: 'background job',
      activitySchedule: 'scheduled task',
      activitySeparator: ', ',
      errorSessionNotFound: 'This conversation could not be found.',
      errorTargetNotFound: 'The target workspace no longer exists.',
      errorTargetMissing: 'The target workspace directory is missing. Choose another workspace.',
      errorSameWorkspace: 'This conversation is already in that workspace.',
      errorSessionActive: 'The conversation is running or has active work. Stop it first, then move it.',
      errorSessionActiveWithActivity: 'The conversation is running or has active work ({activity}) and cannot be moved. Stop it first.',
      errorBusy: 'This conversation is already being moved or deleted.',
      errorUnsupportedOrigin: 'Subagent and side conversations cannot be moved.',
      errorUnreadableSource: 'This conversation’s log cannot be read, so it cannot be moved. You can use “Delete permanently…” to clean it up.',
      errorAmbiguousWorkspace: 'That workspace name matches more than one workspace. Use the workspace ID or its full path.',
      errorNetwork: 'Could not reach the local service. Try again.',
      errorBadResponse: 'The local service returned an unrecognized response.',
      errorOpenUnavailable: 'Could not open the new conversation. Refresh the sidebar and select it manually.',
      errorUnknown: 'Move failed. Try again; if it keeps happening, check the application log.',
      errorLoadUnknown: 'Could not load conversation information. Try again; if it keeps happening, check the application log.',
      menuDelete: 'Delete permanently…',
      deleteTitle: 'Delete conversation permanently',
      deleteDescription: 'This permanently deletes the conversation’s local data. It cannot be undone.',
      deleteWarning: 'Deletes the session log, projection cache, scheduled tasks targeting it, workspace/archive/pin references, image and file attachments used only by this conversation, and backup directories named with its session ID. Active work is stopped first. Logs already uploaded to DeepSeek, files created in workspaces, and other child or forked conversations are not deleted.',
      deleteActiveNote: 'The conversation is running or has active work ({activity}). These are stopped before deletion.',
      deleteCurrentNote: 'This is the currently open conversation; its main view will close when it is deleted.',
      deleteLoading: 'Loading conversation information…',
      deleteReady: 'Confirm permanent deletion.',
      deleteAcknowledge: 'I understand this cannot be undone and confirm permanent deletion.',
      deleteConfirm: 'Delete permanently',
      deleteDeleting: 'Deleting…',
      deleteSuccessTitle: 'Permanently deleted',
      deleteSuccessBody: 'The conversation was permanently deleted.',
      deleteSuccessStats: 'Deleted attachments — images: {images}, files: {files}; scheduled tasks: {tasks}; backups: {backups}.',
      deleteSuccessWarning: 'Some associated data could not be cleaned up. Check the application log.',
      deleteActivityWarning: 'Some active work may not have stopped. Check background jobs.',
      deleteProjectionCacheWarning: 'Some projection cache or cache backup data could not be cleaned up.',
      deleteBackupsWarning: 'Some conversation backups could not be cleaned up.',
      deleteAttachmentsWarning: 'Some image or file attachments could not be cleaned up.',
      deleteAutoResumeWarning: 'The auto-resume marker could not be cleaned up.',
      deleteRefreshFailed: 'The sidebar refresh failed; the deleted conversation may remain visible temporarily.',
      deleteResponseLost: 'The connection was lost after the delete request, but the conversation no longer exists, so deletion completed. Detailed cleanup counts are unavailable.',
      errorSessionLive: 'This conversation is still live in the current DSH process and cannot be deleted safely. Restart DSH and try again.',
      errorSessionResuming: 'This conversation is being restored by automatic resume. Try again later.',
      errorUnsupportedPersistence: 'The current session storage backend does not support permanent deletion (only JSONL file storage is supported).',
      errorWorkspaceReferenceFailed: 'Could not remove workspace, archive, or pin references, so deletion stopped. The conversation may already be stopped and some references may already be removed. Try again.',
      errorScheduleCleanupFailed: 'Could not remove associated scheduled tasks, so deletion stopped. The conversation may already be stopped and some references may already be removed. Try again.',
      errorSessionFileDeleteFailed: 'Could not delete the session log file, so deletion stopped. The conversation may already be stopped and some references may already be removed. Check whether it is in use, then try again.',
      errorCurrentSession: 'The current conversation cannot delete itself through this tool; use the permanent delete action in the sidebar.',
      errorDeleteUnknown: 'Delete failed. Try again; if it keeps happening, check the application log.',
      errorCopyValidationFailed: 'The new conversation failed validation, so the move was cancelled and the original was left unchanged.',
      cleanupFooter: 'Clean up empty chats',
      cleanupTitle: 'Clean up empty chats',
      cleanupDescription: 'Lists conversations that meet all of these conditions: you sent one message and stopped it manually; there is no completed AI reply; there are no tool calls; and there are no later messages or running tasks. The currently open conversation is not listed, and conversations copied or inherited from another conversation are not listed.',
      cleanupLoading: 'Scanning conversations…',
      cleanupEmpty: 'No matching empty chats.',
      cleanupWarning: 'Deleting runs the same permanent cleanup as the Delete action (session log, caches, attachment references, and more) and cannot be undone. If a conversation had already shown part of an AI reply before it was stopped, that partial reply is also deleted; rows marked “Partial AI reply” identify these conversations.',
      cleanupSelectAll: 'Select all',
      cleanupClearAll: 'Clear selection',
      cleanupSelected: 'Selected: {count}',
      cleanupDelete: 'Delete selected ({count})',
      cleanupAcknowledge: 'I confirm these conversations are no longer needed and deleting them cannot be undone.',
      cleanupDeleting: 'Deleting {done}/{total}…',
      cleanupSuccessTitle: 'Cleanup complete',
      cleanupSuccessBody: 'Deleted conversations: {deleted}.',
      cleanupFailed: 'Failed deletions: {failed}',
      cleanupRefreshFailed: 'The sidebar refresh failed; deleted conversations may still be visible.',
      cleanupSkipped: 'Unreadable conversations skipped: {count}',
      cleanupArchived: 'Archived',
      cleanupPinned: 'Pinned',
      cleanupPartialReply: 'Partial AI reply',
      errorCleanupUnknown: 'Could not scan conversations. Try again; if it keeps happening, check the application log.',
      cleanupFound: 'Matching conversations: {count}',
      cleanupPartialWarning: 'Some associated data from deleted conversations could not be fully cleaned up:',
      cleanupPartialTitle: 'Partially completed',
      cleanupFailedTitle: 'Cleanup incomplete',
      cleanupRescan: 'Scan again',
      errorCleanupCurrent: 'The currently open conversation cannot be deleted by cleanup.',
      errorCleanupChanged: 'This conversation changed after the scan (it no longer matches the cleanup criteria or has started running), so it was not deleted.',
    }

    const ERROR_KEYS = {
      session_not_found: 'errorSessionNotFound',
      target_not_found: 'errorTargetNotFound',
      target_missing: 'errorTargetMissing',
      same_workspace: 'errorSameWorkspace',
      session_active: 'errorSessionActive',
      busy: 'errorBusy',
      unsupported_origin: 'errorUnsupportedOrigin',
      ambiguous_workspace: 'errorAmbiguousWorkspace',
      network: 'errorNetwork',
      bad_response: 'errorBadResponse',
      session_live: 'errorSessionLive',
      session_resuming: 'errorSessionResuming',
      unsupported_persistence: 'errorUnsupportedPersistence',
      workspace_reference_failed: 'errorWorkspaceReferenceFailed',
      schedule_cleanup_failed: 'errorScheduleCleanupFailed',
      session_file_delete_failed: 'errorSessionFileDeleteFailed',
      current_session: 'errorCurrentSession',
      copy_validation_failed: 'errorCopyValidationFailed',
      cleanup_current: 'errorCleanupCurrent',
      cleanup_changed: 'errorCleanupChanged',
    }

    const ACTIVITY_KEYS = {
      turn: 'activityTurn',
      subagent: 'activitySubagent',
      job: 'activityJob',
      schedule: 'activitySchedule',
    }

    const TERMINAL_DELETE_CODES = new Set([
      'session_live',
      'unsupported_persistence',
      'session_not_found',
      'current_session',
    ])

    let snapshot = null
    let requestSerial = 0
    const listeners = new Set()

    const subscribe = (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    }
    const getSnapshot = () => snapshot
    const update = (next) => {
      snapshot = next
      for (const listener of [...listeners]) listener()
    }
    const openMover = (sessionId, displayTitle) => {
      closeDelete()
      closeCleanup()
      requestSerial += 1
      update({ sessionId, displayTitle: displayTitle || '', nonce: requestSerial })
    }
    const closeMover = () => { update(null) }

    let deleteSnapshot = null
    let deleteSerial = 0
    const deleteListeners = new Set()
    const subscribeDelete = (listener) => {
      deleteListeners.add(listener)
      return () => { deleteListeners.delete(listener) }
    }
    const getDeleteSnapshot = () => deleteSnapshot
    const updateDelete = (next) => {
      deleteSnapshot = next
      for (const listener of [...deleteListeners]) listener()
    }
    const openDelete = (sessionId, displayTitle) => {
      closeMover()
      closeCleanup()
      deleteSerial += 1
      updateDelete({ sessionId, displayTitle: displayTitle || '', nonce: deleteSerial })
    }
    const closeDelete = () => { updateDelete(null) }

    let cleanupSnapshot = null
    let cleanupSerial = 0
    const cleanupListeners = new Set()
    const subscribeCleanup = (listener) => {
      cleanupListeners.add(listener)
      return () => { cleanupListeners.delete(listener) }
    }
    const getCleanupSnapshot = () => cleanupSnapshot
    const updateCleanup = (next) => {
      cleanupSnapshot = next
      for (const listener of [...cleanupListeners]) listener()
    }
    const openCleanup = () => {
      closeMover()
      closeDelete()
      cleanupSerial += 1
      updateCleanup({ nonce: cleanupSerial })
    }
    const closeCleanup = () => { updateCleanup(null) }

    const STYLE = `
.dsm-menu-item {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 34px;
  padding: 6px 8px;
  border: none;
  border-radius: var(--dsw-radius-md, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  text-align: left;
}
@media (hover: hover) {
  .dsm-menu-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
}
.dsm-menu-item:focus-visible {
  background: var(--dsw-alias-interactive-bg-hover);
  outline: none;
}
.dsm-menu-item-danger { color: var(--dsw-alias-state-error-primary); }
.dsm-menu-item-danger:hover { background: var(--dsw-alias-interactive-bg-hover-danger); }
.dsm-root {
  box-sizing: border-box;
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px;
  pointer-events: auto;
}
.dsm-mask {
  position: absolute;
  inset: var(--dsh-frame-chrome-top, 0px) 0 0;
  background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-bg-base) 65%, transparent));
  backdrop-filter: var(--dsw-mask-blur, blur(2px));
}
.dsm-dialog {
  box-sizing: border-box;
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: min(440px, 100%);
  max-height: 100%;
  overflow: hidden;
  padding: 0 0 24px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-panel, 12px);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  box-shadow: var(--dsw-elevation-prominent);
}
.dsm-dialog:focus { outline: none; }
.dsm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 20px 24px 8px;
}
.dsm-title {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
}
.dsm-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
@media (hover: hover) {
  .dsm-close:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
}
.dsm-close:disabled { opacity: 0.4; cursor: not-allowed; }
.dsm-description {
  margin: 0;
  padding: 0 24px;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.dsm-body {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 24px 0;
}
.dsm-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.dsm-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
}
.dsm-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsm-conversation-title {
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsm-location,
.dsm-note {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.dsm-options {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 220px;
  overflow-y: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsm-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px;
  border-radius: 6px;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}
.dsm-option:not(.dsm-option-disabled):hover { background: var(--dsw-alias-interactive-bg-hover); }
.dsm-option:focus-within { outline: 1px solid var(--dsw-alias-brand-primary); outline-offset: -1px; }
.dsm-option-disabled { cursor: not-allowed; }
.dsm-option-disabled input[type="radio"],
.dsm-option-disabled .dsm-option-title,
.dsm-option-disabled .dsm-option-path { opacity: 0.45; }
.dsm-option input[type="radio"] {
  flex: none;
  margin: 2px 0 0;
  accent-color: var(--dsw-alias-brand-primary);
}
.dsm-option-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dsm-option-title { font-size: 13px; font-weight: 500; line-height: 20px; }
.dsm-option-path {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.dsm-option-missing {
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
  line-height: 16px;
}
.dsm-empty {
  padding: 12px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 8px;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.dsm-error {
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-state-error-primary);
  border-radius: 8px;
  color: var(--dsw-alias-state-error-primary);
  font-size: 13px;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsm-warning-box {
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-state-warn-primary);
  border-radius: 8px;
  color: var(--dsw-alias-state-warn-primary);
  font-size: 13px;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsm-check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font-size: 13px;
  line-height: 20px;
}
.dsm-check input[type="checkbox"] {
  flex: none;
  margin: 3px 0 0;
  accent-color: var(--dsw-alias-brand-primary);
}
.dsm-footer-action {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 42px;
  margin: 8px 0 0;
  padding: 0 10px 0 8px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font: inherit;
  font-size: 14px;
  text-align: left;
  overflow: hidden;
}
@media (hover: hover) {
  .dsm-footer-action:hover { background: var(--dsw-alias-interactive-bg-hover); }
}
.dsm-footer-action:focus-visible {
  background: var(--dsw-alias-interactive-bg-hover);
  outline: 1px solid var(--dsw-alias-brand-primary);
  outline-offset: -1px;
}
.dsm-footer-action-rail {
  width: 36px;
  height: 36px;
  margin: 0;
  justify-content: center;
  padding: 0;
  border-radius: 50%;
}
.dsm-footer-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsm-cleanup-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsm-cleanup-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
}
@media (hover: hover) {
  .dsm-cleanup-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
}
.dsm-cleanup-item:focus-within {
  outline: 1px solid var(--dsw-alias-brand-primary);
  outline-offset: -1px;
}
.dsm-cleanup-item input[type="checkbox"] {
  flex: none;
  margin: 2px 0 0;
  accent-color: var(--dsw-alias-brand-primary);
}
.dsm-cleanup-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dsm-cleanup-title {
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsm-cleanup-preview,
.dsm-cleanup-meta {
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsm-cleanup-preview { font-size: 12px; line-height: 18px; }
.dsm-cleanup-meta { font-size: 11px; line-height: 16px; }
.dsm-cleanup-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.dsm-link {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.dsm-link:focus-visible {
  outline: 1px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.dsm-link:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  text-decoration: none;
}
.dsm-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.dsm-tag {
  padding: 1px 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.dsm-failure-list {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 18px;
}
.dsm-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.dsm-loading {
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.dsm-progress {
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-border-l1);
}
.dsm-progress-bar {
  width: 35%;
  height: 100%;
  border-radius: inherit;
  background: var(--dsw-alias-brand-primary);
  animation: dsm-indeterminate 1.2s ease-in-out infinite;
}
.dsm-progress-bar-determinate {
  width: var(--dsm-progress, 0%);
  animation: none;
  transition: width 120ms ease;
}
@keyframes dsm-indeterminate {
  0% { transform: translateX(-110%); }
  100% { transform: translateX(300%); }
}
@media (prefers-reduced-motion: reduce) {
  .dsm-progress-bar { width: 100%; opacity: 0.55; animation: none; }
}
.dsm-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 18px 24px 0;
}
.dsm-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: var(--dsw-radius-md, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font: inherit;
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
}
.dsm-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.dsm-btn-outline { box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l2); }
.dsm-btn-primary {
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary));
  color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base));
}
.dsm-btn-danger:not(:disabled) { color: var(--dsw-alias-state-error-primary); }
@media (hover: hover) {
  .dsm-btn-outline:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .dsm-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-brand-primary)); }
}
.dsm-btn:focus-visible,
.dsm-close:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.dsm-success {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px 24px 0;
}
.dsm-success-icon {
  flex: none;
  display: inline-flex;
  width: 24px;
  height: 24px;
  color: var(--dsw-alias-state-success-primary);
}
.dsm-failure-icon {
  color: var(--dsw-alias-state-warn-primary);
}
.dsm-success-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.dsm-success-text {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsm-hint,
.dsm-warning {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
}
.dsm-hint { color: var(--dsw-alias-label-secondary); }
.dsm-warning { color: var(--dsw-alias-state-warn-primary); }
`

    function isForegroundDialog(dialog) {
      const candidates = [...dialog.ownerDocument.querySelectorAll(
        '[role="dialog"][aria-modal="true"], [data-menu-popup], [role="menu"]',
      )]
      return candidates.length === 0 || candidates[candidates.length - 1] === dialog
    }

    class ApiError extends Error {
      constructor(code, message, details) {
        super(message)
        this.name = 'SessionMoverApiError'
        this.code = code || 'failed'
        this.details = details || {}
      }
    }

    async function requestJson(path, init, signal) {
      const url = new URL('api/session-mover/' + path, document.baseURI)
      const carrier = globalThis.__DSH_TRANSPORT__ && typeof globalThis.__DSH_TRANSPORT__.fetch === 'function'
        ? globalThis.__DSH_TRANSPORT__.fetch
        : (input, options) => fetch(input, options)
      let response
      try {
        response = await carrier(url.href, { credentials: 'same-origin', ...init, signal })
      } catch (error) {
        throw new ApiError(
          signal && signal.aborted ? 'cancelled' : 'network',
          error instanceof Error ? error.message : String(error),
        )
      }
      let payload
      try {
        payload = await response.json()
      } catch {
        throw new ApiError('bad_response', 'HTTP ' + String(response.status))
      }
      if (!payload || payload.ok !== true) {
        const failure = payload && payload.error ? payload.error : {}
        throw new ApiError(failure.code || 'failed', failure.message || 'HTTP ' + String(response.status), failure.details)
      }
      return payload.value
    }

    function formatActivity(t, activity) {
      if (!Array.isArray(activity) || activity.length === 0) return ''
      return activity.map((entry) => {
        const kind = entry && typeof entry.kind === 'string' ? entry.kind : 'unknown'
        const key = ACTIVITY_KEYS[kind]
        return key === undefined ? kind : t(key)
      }).join(t('activitySeparator'))
    }

    function loadErrorMessage(t, error) {
      const key = error && ERROR_KEYS[error.code]
      if (key !== undefined) return t(key)
      if (typeof console !== 'undefined') console.warn('session-mover: could not load workspaces', error)
      return t('errorLoadUnknown')
    }

    function moveErrorMessage(t, error) {
      if (error && error.code === 'session_active' && error.details
        && Array.isArray(error.details.activity) && error.details.activity.length > 0) {
        return t('errorSessionActiveWithActivity', { activity: formatActivity(t, error.details.activity) })
      }
      const key = error && ERROR_KEYS[error.code]
      if (key !== undefined) return t(key)
      if (typeof console !== 'undefined') console.warn('session-mover: move failed', error)
      return t('errorUnknown')
    }

    function deleteErrorMessage(t, error) {
      const key = error && ERROR_KEYS[error.code]
      if (key !== undefined) return t(key)
      if (typeof console !== 'undefined') console.warn('session-mover: delete failed', error)
      return t('errorDeleteUnknown')
    }

    function cleanupErrorMessage(t, error) {
      const key = error && ERROR_KEYS[error.code]
      if (key !== undefined) return t(key)
      if (typeof console !== 'undefined') console.warn('session-mover: cleanup scan failed', error)
      return t('errorCleanupUnknown')
    }

    function deleteWarningKeys(result) {
      if (result === null || result === undefined) return []
      const keys = []
      if (result.responseLost) {
        keys.push('deleteResponseLost')
      } else {
        if (result.activityStopFailed) keys.push('deleteActivityWarning')
        if (result.projectionCacheFailed) keys.push('deleteProjectionCacheWarning')
        if (result.backupsFailed) keys.push('deleteBackupsWarning')
        if (result.attachmentsIncomplete || result.attachmentCleanupSkipped) keys.push('deleteAttachmentsWarning')
        if (result.autoResumeMarkerFailed) keys.push('deleteAutoResumeWarning')
        if (Array.isArray(result.warnings) && result.warnings.length > 0 && keys.length === 0) {
          keys.push('deleteSuccessWarning')
        }
      }
      if (result.refreshFailed) keys.push('deleteRefreshFailed')
      return keys
    }

    function closeIcon() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none', 'aria-hidden': true,
      }, h('path', {
        d: 'M3 3l8 8M11 3l-8 8',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
      }))
    }

    function successIcon() {
      return h('svg', {
        width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true,
      },
      h('circle', { cx: 12, cy: 12, r: 9, stroke: 'currentColor', strokeWidth: 1.8 }),
      h('path', {
        d: 'M7.8 12.2l2.8 2.8 5.6-6',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function warningIcon() {
      return h('svg', {
        width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true,
      },
      h('circle', { cx: 12, cy: 12, r: 9, stroke: 'currentColor', strokeWidth: 1.8 }),
      h('path', {
        d: 'M12 7v6M12 16.5v.5',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
      }))
    }

    function cleanupIcon(size = 16) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true,
      },
      h('path', {
        d: 'M4 7h16M9 7V5h6v2M7 7l1 12h8l1-12',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M10 11v5M14 11v5',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
      }))
    }

    function SessionMenuItem({ sessionId, displayTitle, useMenuOpenState, t, label, danger, open }) {
      const [, setMenuOpen] = useMenuOpenState()
      return h(React.Fragment, null,
        h('style', null, STYLE),
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'dsm-menu-item' + (danger ? ' dsm-menu-item-danger' : ''),
          onClick: () => {
            setMenuOpen(false)
            open(sessionId, displayTitle)
          },
        }, t(label)))
    }

    function MenuEntry(props) {
      return h(SessionMenuItem, { ...props, label: 'menuMove', danger: false, open: props.openMover })
    }

    function DeleteMenuEntry(props) {
      return h(SessionMenuItem, { ...props, label: 'menuDelete', danger: true, open: props.openDelete })
    }

    function CleanupFooterAction({ wide, t, openCleanup, canUseCleanup }) {
      if (canUseCleanup === false) return null
      const label = t('cleanupFooter')
      return h(React.Fragment, null,
        h('style', null, STYLE),
        h('button', {
          type: 'button',
          className: 'dsm-footer-action' + (wide ? '' : ' dsm-footer-action-rail'),
          'aria-label': label,
          'aria-haspopup': 'dialog',
          title: label,
          onClick: () => { openCleanup() },
        },
        cleanupIcon(wide ? 16 : 18),
        wide ? h('span', { className: 'dsm-footer-label' }, label) : null))
    }

    function MoverOverlay({ t, openSession, refreshSessions, canOpenSession }) {
      const request = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
      const dialogRef = useRef(null)
      const closeRef = useRef(() => {})
      const mountedRef = useRef(true)
      const [phase, setPhase] = useState('loading')
      const [info, setInfo] = useState(null)
      const [loadError, setLoadError] = useState(null)
      const [moveError, setMoveError] = useState(null)
      const [selected, setSelected] = useState('')
      const [result, setResult] = useState(null)
      const [reloadToken, setReloadToken] = useState(0)
      const [opening, setOpening] = useState(false)
      const [openError, setOpenError] = useState(null)

      useEffect(() => {
        mountedRef.current = true
        return () => { mountedRef.current = false }
      }, [])

      const requestKey = request ? request.sessionId + ':' + String(request.nonce) : ''
      useEffect(() => {
        if (!request) {
          setPhase('loading')
          setInfo(null)
          setLoadError(null)
          setMoveError(null)
          setSelected('')
          setResult(null)
          setOpening(false)
          setOpenError(null)
          return undefined
        }
        const controller = new AbortController()
        setPhase('loading')
        setInfo(null)
        setLoadError(null)
        setMoveError(null)
        setSelected('')
        setResult(null)
        setOpening(false)
        setOpenError(null)
        const query = new URLSearchParams({ sessionId: request.sessionId })
        requestJson('info?' + query.toString(), { method: 'GET' }, controller.signal)
          .then((value) => {
            if (controller.signal.aborted) return
            setInfo(value)
            const usable = value.workspaces.filter(workspace => workspace.status === 'ok')
            // Preselect only the unambiguous case; with several targets the user
            // chooses explicitly before an operation that archives the original.
            setSelected(usable.length === 1 ? usable[0].workspaceId : '')
            setPhase('ready')
          })
          .catch((error) => {
            if (controller.signal.aborted) return
            setLoadError(error)
            setPhase('error')
          })
        return () => { controller.abort() }
      }, [requestKey, reloadToken])

      const moving = phase === 'moving'
      const handleClose = () => {
        if (moving || opening) return
        closeMover()
      }
      closeRef.current = handleClose

      const open = request !== null
      useEffect(() => {
        if (!open) return undefined
        const dialog = dialogRef.current
        if (!dialog) return undefined
        const doc = dialog.ownerDocument
        const previous = doc.activeElement !== null && typeof doc.activeElement.focus === 'function'
          ? doc.activeElement
          : null
        const initial = dialog.querySelector('[data-dsm-autofocus]')
          || dialog.querySelector(FOCUSABLE)
          || dialog
        if (!dialog.contains(doc.activeElement)) {
          try { initial.focus({ preventScroll: true }) } catch { initial.focus() }
        }
        const onKeyDown = (event) => {
          if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
          if (!isForegroundDialog(dialog)) return
          if (event.key === 'Escape' && !event.shiftKey) {
            event.preventDefault()
            if (!event.repeat) closeRef.current()
            return
          }
          if (event.key !== 'Tab') return
          const items = [...dialog.querySelectorAll(FOCUSABLE)]
            .filter(item => !item.closest('[inert], [hidden]'))
          if (items.length === 0) {
            event.preventDefault()
            dialog.focus()
            return
          }
          const first = items[0]
          const last = items[items.length - 1]
          const active = doc.activeElement
          const atEdge = event.shiftKey ? active === first : active === last
          if (!dialog.contains(active) || active === dialog || atEdge) {
            event.preventDefault()
            ;(event.shiftKey ? last : first).focus()
          }
        }
        doc.addEventListener('keydown', onKeyDown)
        return () => {
          doc.removeEventListener('keydown', onKeyDown)
          if (previous !== null && previous.isConnected) {
            try { previous.focus({ preventScroll: true }) } catch { previous.focus() }
          }
        }
      }, [open])

      useEffect(() => {
        if (!open || phase === 'loading' || phase === 'moving') return
        const dialog = dialogRef.current
        if (dialog !== null && !dialog.contains(dialog.ownerDocument.activeElement)) {
          try { dialog.focus({ preventScroll: true }) } catch { dialog.focus() }
        }
      }, [phase, open])

      if (!request) return null

      const title = info && info.title ? info.title : (request.displayTitle || t('dialogUntitled'))
      const currentLocation = info && info.currentWorkspace
        ? info.currentWorkspace.title
        : t('dialogUngrouped')
      const unsupported = info !== null && info.supported === false
      const unreadable = info !== null && info.readable === false
      const availableWorkspaces = info ? info.workspaces.filter(workspace => workspace.status === 'ok') : []
      const activity = info && Array.isArray(info.activity) ? info.activity : []
      const active = activity.length > 0
      const activeText = active ? formatActivity(t, activity) : ''
      const canMove = phase === 'ready' && selected !== '' && !unsupported && !unreadable && !active && availableWorkspaces.length > 0
      const canOpen = typeof openSession === 'function'
        && (typeof canOpenSession !== 'function' || canOpenSession())
      const moveErrorText = moveError === null ? null : moveErrorMessage(t, moveError)
      const loadErrorText = loadError === null ? null : loadErrorMessage(t, loadError)

      const startMove = async () => {
        if (!info || selected === '' || !canMove) return
        setPhase('moving')
        setMoveError(null)
        try {
          const value = await requestJson('move', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId: info.sessionId, workspaceId: selected }),
          })
          let refreshFailed = false
          if (typeof refreshSessions === 'function') {
            try {
              await refreshSessions()
            } catch (error) {
              refreshFailed = true
              if (typeof console !== 'undefined') console.warn('session-mover: session list refresh failed', error)
            }
          }
          if (!mountedRef.current) return
          setResult({ ...value, refreshFailed })
          setPhase('success')
        } catch (error) {
          if (!mountedRef.current) return
          setMoveError(error)
          setPhase('ready')
        }
      }

      const openConversation = async () => {
        if (result === null || opening) return
        setOpening(true)
        setOpenError(null)
        try {
          if (typeof refreshSessions === 'function') {
            try {
              await refreshSessions()
            } catch (error) {
              if (typeof console !== 'undefined') console.warn('session-mover: session list refresh failed', error)
            }
          }
          if (typeof canOpenSession === 'function' && !canOpenSession()) {
            setOpenError(t('errorOpenUnavailable'))
            return
          }
          const opened = typeof openSession === 'function' ? openSession(result.newSessionId) : false
          if (opened === false) {
            setOpenError(t('errorOpenUnavailable'))
            return
          }
          closeMover()
        } catch (error) {
          if (typeof console !== 'undefined') console.warn('session-mover: open conversation failed', error)
          setOpenError(t('errorOpenUnavailable'))
        } finally {
          if (mountedRef.current) setOpening(false)
        }
      }

      const successBody = result === null ? null : h('div', { className: 'dsm-success' },
        h('span', { className: 'dsm-success-icon' }, successIcon()),
        h('div', { className: 'dsm-success-body' },
          h('p', { id: 'dsm-success-text', className: 'dsm-success-text' }, t('dialogSuccessBody', { title: result.workspaceTitle })),
          h('p', {
            className: 'dsm-hint',
          }, t(result.targetArchived ? 'dialogSuccessHintArchived' : 'dialogSuccessHint')),
          result.warning ? h('p', { className: 'dsm-warning' }, t('dialogWarning')) : null,
          result.refreshFailed ? h('p', { className: 'dsm-warning' }, t('dialogRefreshFailed')) : null,
          openError !== null ? h('div', { className: 'dsm-error', role: 'alert' }, openError) : null))

      const progress = h('div', {
        className: 'dsm-progress',
        role: 'progressbar',
        'aria-label': t('dialogProgressLabel'),
      }, h('div', { className: 'dsm-progress-bar' }))

      const workspaceOptions = info === null ? null : h('div', {
        className: 'dsm-options',
        role: 'radiogroup',
        'aria-label': t('dialogTarget'),
      }, info.workspaces.map((workspace) => {
        const disabled = workspace.status !== 'ok' || moving
        return h('label', {
          key: workspace.workspaceId,
          className: 'dsm-option' + (disabled ? ' dsm-option-disabled' : ''),
        },
        h('input', {
          type: 'radio',
          name: RADIO_NAME,
          value: workspace.workspaceId,
          checked: selected === workspace.workspaceId,
          disabled,
          onChange: () => {
            setSelected(workspace.workspaceId)
            setMoveError(null)
          },
        }),
        h('span', { className: 'dsm-option-text' },
          h('span', { className: 'dsm-option-title' }, workspace.title),
          h('span', { className: 'dsm-option-path' }, workspace.path),
          workspace.status === 'ok'
            ? null
            : h('span', { className: 'dsm-option-missing' }, t('dialogMissingDir'))))
      }))

      const targetContent = info === null
        ? null
        : info.workspaces.length === 0
          ? h('div', { className: 'dsm-empty' }, t('dialogNoWorkspaces'))
          : h(React.Fragment, null,
            availableWorkspaces.length === 0
              ? h('div', { className: 'dsm-empty' }, t('dialogNoUsableWorkspaces'))
              : null,
            workspaceOptions)

      const readyBody = h(React.Fragment, null,
        h('p', { id: 'dsm-description', className: 'dsm-description' }, t('dialogDescription')),
        h('div', { className: 'dsm-body' },
          moving ? progress : null,
          moveErrorText !== null ? h('div', { className: 'dsm-error', role: 'alert' }, moveErrorText) : null,
          h('div', { className: 'dsm-section' },
            h('div', { className: 'dsm-label' }, t('dialogConversation')),
            h('div', { className: 'dsm-card' },
              h('div', { className: 'dsm-conversation-title' }, title),
              h('div', { className: 'dsm-location' }, t('dialogCurrentLocationValue', { location: currentLocation })),
              info && info.archived
                ? h('div', { className: 'dsm-note' }, t('dialogArchivedNote'))
                : null)),
          unsupported ? h('div', { className: 'dsm-error', role: 'alert' }, t('errorUnsupportedOrigin')) : null,
          unreadable ? h('div', { className: 'dsm-error', role: 'alert' }, t('errorUnreadableSource')) : null,
          active ? h('div', { className: 'dsm-error', role: 'alert' }, t('dialogActiveNote', { activity: activeText })) : null,
          h('div', { className: 'dsm-section' },
            h('div', { className: 'dsm-label' }, t('dialogTarget')),
            targetContent)))

      let footer
      if (phase === 'success') {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            disabled: opening,
            onClick: () => { closeMover() },
          }, t('dialogDone')),
          canOpen
            ? h('button', {
              type: 'button',
              className: 'dsm-btn dsm-btn-primary',
              disabled: opening,
              onClick: () => { void openConversation() },
            }, opening ? t('dialogOpening') : t('dialogOpen'))
            : null)
      } else if (phase === 'error') {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            onClick: () => { closeMover() },
          }, t('dialogClose')),
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-primary',
            onClick: () => {
              setLoadError(null)
              setReloadToken(value => value + 1)
            },
          }, t('dialogRetry')))
      } else {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            disabled: moving,
            onClick: () => { handleClose() },
          }, t('dialogCancel')),
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-primary',
            disabled: !canMove,
            onClick: () => { void startMove() },
          }, moving ? t('dialogMoving') : t('dialogMove')))
      }

      let statusText = ''
      if (phase === 'loading') {
        statusText = t('dialogLoading')
      } else if (phase === 'moving') {
        statusText = t('dialogMoving')
      } else if (phase === 'error') {
        statusText = loadErrorText ?? ''
      } else if (phase === 'success') {
        if (result === null) {
          statusText = t('dialogSuccessTitle')
        } else {
        statusText = t('dialogSuccessBody', { title: result.workspaceTitle }) + ' '
          + t(result.targetArchived ? 'dialogSuccessHintArchived' : 'dialogSuccessHint')
          if (result.warning) statusText += ' ' + t('dialogWarning')
          if (result.refreshFailed) statusText += ' ' + t('dialogRefreshFailed')
        }
      } else if (phase === 'ready') {
        if (unsupported) statusText = t('errorUnsupportedOrigin')
        else if (unreadable) statusText = t('errorUnreadableSource')
        else if (active) statusText = t('dialogActiveNote', { activity: activeText })
        else if (moveErrorText !== null) statusText = moveErrorText
        else statusText = t('dialogReady')
      }

      return h(React.Fragment, null,
        h('style', null, STYLE),
        h('div', {
          className: 'dsm-root',
          role: 'presentation',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) handleClose()
          },
        },
        h('div', { className: 'dsm-mask', 'aria-hidden': true, onClick: handleClose }),
        h('div', {
          ref: dialogRef,
          className: 'dsm-dialog',
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': 'dsm-title',
          'aria-describedby': phase === 'success' ? 'dsm-success-text' : 'dsm-description',
          'aria-busy': phase === 'loading' || phase === 'moving' || opening,
          tabIndex: -1,
        },
        h('div', { className: 'dsm-header' },
          h('h2', { id: 'dsm-title', className: 'dsm-title' }, phase === 'success' ? t('dialogSuccessTitle') : t('dialogTitle')),
          h('button', {
            type: 'button',
            className: 'dsm-close',
            'aria-label': t('dialogClose'),
            disabled: moving || opening,
            'data-dsm-autofocus': '',
            onClick: () => { handleClose() },
          }, closeIcon())),
        h('div', { className: 'dsm-sr-only', role: 'status', 'aria-live': 'polite' }, statusText),
        phase === 'success' ? successBody : null,
        phase === 'loading'
          ? h(React.Fragment, null,
            h('p', { id: 'dsm-description', className: 'dsm-description' }, t('dialogDescription')),
            h('div', { className: 'dsm-body' },
              h('div', { className: 'dsm-loading' },
                h('span', null, t('dialogLoading')),
                progress)))
          : null,
        phase === 'error'
          ? h(React.Fragment, null,
            h('p', { id: 'dsm-description', className: 'dsm-description' }, t('dialogDescription')),
            h('div', { className: 'dsm-body' },
              h('div', { className: 'dsm-error', role: 'alert' }, loadErrorText)))
          : null,
        phase === 'ready' || phase === 'moving' ? readyBody : null,
        footer)))
    }

    function DeleteOverlay({ t, refreshSessions, isCurrentSession }) {
      const request = useSyncExternalStore(subscribeDelete, getDeleteSnapshot, getDeleteSnapshot)
      const dialogRef = useRef(null)
      const closeRef = useRef(() => {})
      const mountedRef = useRef(true)
      const [phase, setPhase] = useState('loading')
      const [info, setInfo] = useState(null)
      const [loadError, setLoadError] = useState(null)
      const [deleteError, setDeleteError] = useState(null)
      const [result, setResult] = useState(null)
      const [reloadToken, setReloadToken] = useState(0)
      const [acknowledged, setAcknowledged] = useState(false)

      useEffect(() => {
        mountedRef.current = true
        return () => { mountedRef.current = false }
      }, [])

      const requestKey = request ? request.sessionId + ':' + String(request.nonce) : ''
      useEffect(() => {
        if (!request) {
          setPhase('loading')
          setInfo(null)
          setLoadError(null)
          setDeleteError(null)
          setResult(null)
          setAcknowledged(false)
          return undefined
        }
        const controller = new AbortController()
        setPhase('loading')
        setInfo(null)
        setLoadError(null)
        setDeleteError(null)
        setResult(null)
        setAcknowledged(false)
        const query = new URLSearchParams({ sessionId: request.sessionId })
        requestJson('info?' + query.toString(), { method: 'GET' }, controller.signal)
          .then((value) => {
            if (controller.signal.aborted) return
            setInfo(value)
            setPhase('ready')
          })
          .catch((error) => {
            if (controller.signal.aborted) return
            setLoadError(error)
            setPhase('error')
          })
        return () => { controller.abort() }
      }, [requestKey, reloadToken])

      const deleting = phase === 'deleting'
      const handleClose = () => {
        if (deleting) return
        closeDelete()
      }
      closeRef.current = handleClose

      const open = request !== null
      useEffect(() => {
        if (!open) return undefined
        const dialog = dialogRef.current
        if (!dialog) return undefined
        const doc = dialog.ownerDocument
        const previous = doc.activeElement !== null && typeof doc.activeElement.focus === 'function'
          ? doc.activeElement
          : null
        const initial = dialog.querySelector('[data-dsm-autofocus]')
          || dialog.querySelector(FOCUSABLE)
          || dialog
        if (!dialog.contains(doc.activeElement)) {
          try { initial.focus({ preventScroll: true }) } catch { initial.focus() }
        }
        const onKeyDown = (event) => {
          if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
          if (!isForegroundDialog(dialog)) return
          if (event.key === 'Escape' && !event.shiftKey) {
            event.preventDefault()
            if (!event.repeat) closeRef.current()
            return
          }
          if (event.key !== 'Tab') return
          const items = [...dialog.querySelectorAll(FOCUSABLE)]
            .filter(item => !item.closest('[inert], [hidden]'))
          if (items.length === 0) {
            event.preventDefault()
            dialog.focus()
            return
          }
          const first = items[0]
          const last = items[items.length - 1]
          const active = doc.activeElement
          const atEdge = event.shiftKey ? active === first : active === last
          if (!dialog.contains(active) || active === dialog || atEdge) {
            event.preventDefault()
            ;(event.shiftKey ? last : first).focus()
          }
        }
        doc.addEventListener('keydown', onKeyDown)
        return () => {
          doc.removeEventListener('keydown', onKeyDown)
          if (previous !== null && previous.isConnected) {
            try { previous.focus({ preventScroll: true }) } catch { previous.focus() }
          }
        }
      }, [open])

      useEffect(() => {
        if (!open || phase === 'loading' || phase === 'deleting') return
        const dialog = dialogRef.current
        if (dialog !== null && !dialog.contains(dialog.ownerDocument.activeElement)) {
          try { dialog.focus({ preventScroll: true }) } catch { dialog.focus() }
        }
      }, [phase, open])

      if (!request) return null

      const title = info && info.title ? info.title : (request.displayTitle || t('dialogUntitled'))
      const currentLocation = info && info.currentWorkspace
        ? info.currentWorkspace.title
        : t('dialogUngrouped')
      const activity = info && Array.isArray(info.activity) ? info.activity : []
      const activeText = activity.length > 0 ? formatActivity(t, activity) : ''
      const deleteErrorText = deleteError === null ? null : deleteErrorMessage(t, deleteError)
      const loadErrorText = loadError === null ? null : loadErrorMessage(t, loadError)
      let isCurrent = false
      try {
        isCurrent = info !== null && typeof isCurrentSession === 'function' && isCurrentSession(info.sessionId)
      } catch {}
      const terminalDeleteError = phase === 'ready' && deleteError !== null
        && TERMINAL_DELETE_CODES.has(deleteError.code)

      const refreshAfterDelete = async () => {
        if (typeof refreshSessions !== 'function') return false
        try {
          await refreshSessions()
          return false
        } catch (error) {
          if (typeof console !== 'undefined') console.warn('session-mover: session list refresh failed', error)
          return true
        }
      }

      const startDelete = async () => {
        if (!info || deleting || !acknowledged) return
        setPhase('deleting')
        setDeleteError(null)
        try {
          const value = await requestJson('delete', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId: info.sessionId }),
          })
          const refreshFailed = await refreshAfterDelete()
          if (!mountedRef.current) return
          setResult({ ...value, refreshFailed })
          setPhase('success')
        } catch (error) {
          if (!mountedRef.current) return
          if (error && (error.code === 'network' || error.code === 'bad_response')) {
            let gone = false
            try {
              const query = new URLSearchParams({ sessionId: info.sessionId })
              await requestJson('info?' + query.toString(), { method: 'GET' })
            } catch (probeError) {
              if (probeError && probeError.code === 'session_not_found') gone = true
            }
            if (!mountedRef.current) return
            if (gone) {
              const refreshFailed = await refreshAfterDelete()
              if (!mountedRef.current) return
              setResult({
                deletedSessionId: info.sessionId,
                deletedImageAttachments: 0,
                deletedFileAttachments: 0,
                deletedScheduledTasks: 0,
                deletedBackups: 0,
                attachmentCleanupSkipped: true,
                attachmentsIncomplete: true,
                activityStopFailed: false,
                projectionCacheFailed: false,
                backupsFailed: false,
                autoResumeMarkerFailed: false,
                warnings: [],
                responseLost: true,
                refreshFailed,
              })
              setPhase('success')
              return
            }
          }
          setDeleteError(error)
          setPhase('ready')
        }
      }

      const progress = h('div', {
        className: 'dsm-progress',
        role: 'progressbar',
        'aria-label': t('dialogProgressLabel'),
      }, h('div', { className: 'dsm-progress-bar' }))

      const warningBox = h('div', { id: 'dsm-delete-warning', className: 'dsm-warning-box' }, t('deleteWarning'))

      const successWarningKeys = deleteWarningKeys(result)
      const successStats = result === null ? null : {
        images: result.deletedImageAttachments ?? 0,
        files: result.deletedFileAttachments ?? 0,
        tasks: result.deletedScheduledTasks ?? 0,
        backups: result.deletedBackups ?? 0,
      }
      const successBody = result === null ? null : h('div', { className: 'dsm-success' },
        h('span', { className: 'dsm-success-icon' }, successIcon()),
        h('div', { className: 'dsm-success-body' },
          h('p', { id: 'dsm-delete-success-text', className: 'dsm-success-text' }, t('deleteSuccessBody')),
          result.responseLost ? null : h('p', { className: 'dsm-hint' }, t('deleteSuccessStats', successStats)),
          ...successWarningKeys.map(key => h('p', { key, className: 'dsm-warning' }, t(key)))))

      const readyBody = h(React.Fragment, null,
        h('p', { id: 'dsm-delete-description', className: 'dsm-description' }, t('deleteDescription')),
        h('div', { className: 'dsm-body' },
          deleting ? progress : null,
          deleteErrorText !== null ? h('div', { className: 'dsm-error', role: 'alert' }, deleteErrorText) : null,
          warningBox,
          h('div', { className: 'dsm-section' },
            h('div', { className: 'dsm-label' }, t('dialogConversation')),
            h('div', { className: 'dsm-card' },
              h('div', { className: 'dsm-conversation-title' }, title),
              h('div', { className: 'dsm-location' }, t('dialogCurrentLocationValue', { location: currentLocation })),
              info && info.archived
                ? h('div', { className: 'dsm-note' }, t('dialogArchivedNote'))
                : null)),
          activity.length > 0
            ? h('div', { className: 'dsm-warning-box' }, t('deleteActiveNote', { activity: activeText }))
            : null,
          isCurrent
            ? h('div', { className: 'dsm-warning-box' }, t('deleteCurrentNote'))
            : null,
          h('label', { className: 'dsm-check' },
            h('input', {
              type: 'checkbox',
              checked: acknowledged,
              disabled: deleting || terminalDeleteError,
              onChange: (event) => { setAcknowledged(event.target.checked) },
            }),
            h('span', null, t('deleteAcknowledge')))))

      let footer
      if (phase === 'success') {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            onClick: () => { closeDelete() },
          }, t('dialogDone')))
      } else if (phase === 'error') {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            onClick: () => { closeDelete() },
          }, t('dialogClose')),
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-primary',
            onClick: () => {
              setLoadError(null)
              setReloadToken(value => value + 1)
            },
          }, t('dialogRetry')))
      } else if (terminalDeleteError) {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            onClick: () => { closeDelete() },
          }, t('dialogClose')))
      } else {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            disabled: deleting,
            onClick: () => { handleClose() },
          }, t('dialogCancel')),
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline dsm-btn-danger',
            disabled: deleting || info === null || !acknowledged,
            onClick: () => { void startDelete() },
          }, deleting ? t('deleteDeleting') : t('deleteConfirm')))
      }

      let statusText = ''
      if (phase === 'loading') {
        statusText = t('deleteLoading')
      } else if (phase === 'deleting') {
        statusText = t('deleteDeleting')
      } else if (phase === 'error') {
        statusText = loadErrorText ?? ''
      } else if (phase === 'success') {
        statusText = t('deleteSuccessBody')
        if (result !== null && result.responseLost !== true && successStats !== null) {
          statusText += ' ' + t('deleteSuccessStats', successStats)
        }
        if (successWarningKeys.length > 0) {
          statusText += ' ' + successWarningKeys.map(key => t(key)).join(' ')
        }
      } else if (phase === 'ready') {
        const parts = []
        if (deleteErrorText !== null) parts.push(deleteErrorText)
        if (activity.length > 0) parts.push(t('deleteActiveNote', { activity: activeText }))
        if (isCurrent) parts.push(t('deleteCurrentNote'))
        if (parts.length === 0) parts.push(t('deleteReady'))
        statusText = parts.join(' ')
      }

      return h(React.Fragment, null,
        h('style', null, STYLE),
        h('div', {
          className: 'dsm-root',
          role: 'presentation',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) handleClose()
          },
        },
        h('div', { className: 'dsm-mask', 'aria-hidden': true, onClick: handleClose }),
        h('div', {
          ref: dialogRef,
          className: 'dsm-dialog',
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': 'dsm-delete-title',
          'aria-describedby': phase === 'success'
            ? 'dsm-delete-success-text'
            : phase === 'ready' || deleting
              ? 'dsm-delete-description dsm-delete-warning'
              : 'dsm-delete-description',
          'aria-busy': phase === 'loading' || deleting,
          tabIndex: -1,
        },
        h('div', { className: 'dsm-header' },
          h('h2', { id: 'dsm-delete-title', className: 'dsm-title' }, phase === 'success' ? t('deleteSuccessTitle') : t('deleteTitle')),
          h('button', {
            type: 'button',
            className: 'dsm-close',
            'aria-label': t('dialogClose'),
            disabled: deleting,
            'data-dsm-autofocus': '',
            onClick: () => { handleClose() },
          }, closeIcon())),
        h('div', { className: 'dsm-sr-only', role: 'status', 'aria-live': 'polite' }, statusText),
        phase === 'success' ? successBody : null,
        phase === 'loading'
          ? h(React.Fragment, null,
            h('p', { id: 'dsm-delete-description', className: 'dsm-description' }, t('deleteDescription')),
            h('div', { className: 'dsm-body' },
              h('div', { className: 'dsm-loading' },
                h('span', null, t('deleteLoading')),
                progress)))
          : null,
        phase === 'error'
          ? h(React.Fragment, null,
            h('p', { id: 'dsm-delete-description', className: 'dsm-description' }, t('deleteDescription')),
            h('div', { className: 'dsm-body' },
              h('div', { className: 'dsm-error', role: 'alert' }, loadErrorText)))
          : null,
        phase === 'ready' || deleting ? readyBody : null,
        footer)))
    }

    function CleanupOverlay({ t, refreshSessions, isCurrentSession, currentSessionId }) {
      const request = useSyncExternalStore(subscribeCleanup, getCleanupSnapshot, getCleanupSnapshot)
      const dialogRef = useRef(null)
      const closeRef = useRef(() => {})
      const mountedRef = useRef(true)
      const [phase, setPhase] = useState('loading')
      const [candidates, setCandidates] = useState([])
      const [scanMeta, setScanMeta] = useState({ scanned: 0, skipped: 0 })
      const [selected, setSelected] = useState(new Set())
      const [acknowledged, setAcknowledged] = useState(false)
      const [loadError, setLoadError] = useState(null)
      const [result, setResult] = useState(null)
      const [deleteProgress, setDeleteProgress] = useState({ done: 0, total: 0 })
      const [reloadToken, setReloadToken] = useState(0)

      useEffect(() => {
        mountedRef.current = true
        return () => { mountedRef.current = false }
      }, [])

      const requestKey = request ? String(request.nonce) : ''
      useEffect(() => {
        if (!request) {
          setPhase('loading')
          setCandidates([])
          setScanMeta({ scanned: 0, skipped: 0 })
          setSelected(new Set())
          setAcknowledged(false)
          setLoadError(null)
          setResult(null)
          setDeleteProgress({ done: 0, total: 0 })
          return undefined
        }
        const controller = new AbortController()
        setPhase('loading')
        setCandidates([])
        setScanMeta({ scanned: 0, skipped: 0 })
        setSelected(new Set())
        setAcknowledged(false)
        setLoadError(null)
        setResult(null)
        setDeleteProgress({ done: 0, total: 0 })
        requestJson('cleanup', { method: 'GET' }, controller.signal)
          .then((value) => {
            if (controller.signal.aborted) return
            const visible = Array.isArray(value.candidates)
              ? value.candidates.filter((candidate) => {
                if (typeof isCurrentSession !== 'function') return false
                try { return !isCurrentSession(candidate.sessionId) } catch { return false }
              })
              : []
            setCandidates(visible)
            setScanMeta({ scanned: value.scanned ?? 0, skipped: value.skipped ?? 0 })
            setPhase('ready')
          })
          .catch((error) => {
            if (controller.signal.aborted) return
            setLoadError(error)
            setPhase('error')
          })
        return () => { controller.abort() }
      }, [requestKey, reloadToken])

      const deleting = phase === 'deleting'
      const handleClose = () => {
        if (deleting) return
        closeCleanup()
      }
      closeRef.current = handleClose

      const open = request !== null
      useEffect(() => {
        if (!open) return undefined
        const dialog = dialogRef.current
        if (!dialog) return undefined
        const doc = dialog.ownerDocument
        const previous = doc.activeElement !== null && typeof doc.activeElement.focus === 'function'
          ? doc.activeElement
          : null
        const initial = dialog.querySelector('[data-dsm-autofocus]')
          || dialog.querySelector(FOCUSABLE)
          || dialog
        if (!dialog.contains(doc.activeElement)) {
          try { initial.focus({ preventScroll: true }) } catch { initial.focus() }
        }
        const onKeyDown = (event) => {
          if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
          if (!isForegroundDialog(dialog)) return
          if (event.key === 'Escape' && !event.shiftKey) {
            event.preventDefault()
            if (!event.repeat) closeRef.current()
            return
          }
          if (event.key !== 'Tab') return
          const items = [...dialog.querySelectorAll(FOCUSABLE)]
            .filter(item => !item.closest('[inert], [hidden]'))
          if (items.length === 0) {
            event.preventDefault()
            dialog.focus()
            return
          }
          const first = items[0]
          const last = items[items.length - 1]
          const active = doc.activeElement
          const atEdge = event.shiftKey ? active === first : active === last
          if (!dialog.contains(active) || active === dialog || atEdge) {
            event.preventDefault()
            ;(event.shiftKey ? last : first).focus()
          }
        }
        doc.addEventListener('keydown', onKeyDown)
        return () => {
          doc.removeEventListener('keydown', onKeyDown)
          if (previous !== null && previous.isConnected) {
            try { previous.focus({ preventScroll: true }) } catch { previous.focus() }
          }
        }
      }, [open])

      useEffect(() => {
        if (!open || phase === 'loading' || phase === 'deleting') return
        const dialog = dialogRef.current
        if (dialog !== null && !dialog.contains(dialog.ownerDocument.activeElement)) {
          try { dialog.focus({ preventScroll: true }) } catch { dialog.focus() }
        }
      }, [phase, open])

      if (!request) return null

      const allSelected = candidates.length > 0
        && candidates.every(candidate => selected.has(candidate.sessionId))
      const selectedCount = candidates.reduce(
        (count, candidate) => count + (selected.has(candidate.sessionId) ? 1 : 0),
        0,
      )
      const loadErrorText = loadError === null ? null : cleanupErrorMessage(t, loadError)

      const toggleCandidate = (sessionId) => {
        setSelected((previous) => {
          const next = new Set(previous)
          if (next.has(sessionId)) next.delete(sessionId)
          else next.add(sessionId)
          return next
        })
      }
      const toggleAll = () => {
        setSelected(allSelected
          ? new Set()
          : new Set(candidates.map(candidate => candidate.sessionId)))
      }

      const startCleanup = async () => {
        if (phase !== 'ready' || selectedCount === 0 || !acknowledged) return
        const targets = candidates.filter(candidate => selected.has(candidate.sessionId))
        if (targets.length === 0) return
        setPhase('deleting')
        setLoadError(null)
        setDeleteProgress({ done: 0, total: targets.length })
        const failures = []
        const warningKeys = new Set()
        let deleted = 0
        const currentId = typeof currentSessionId === 'function' ? currentSessionId() : null
        for (let index = 0; index < targets.length; index += 1) {
          if (!mountedRef.current) return
          const candidate = targets[index]
          try {
            const value = await requestJson('cleanup-delete', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                sessionId: candidate.sessionId,
                currentSessionId: currentId,
              }),
            })
            deleted += 1
            for (const key of deleteWarningKeys(value)) warningKeys.add(key)
          } catch (error) {
            failures.push({
              sessionId: candidate.sessionId,
              title: candidate.title || t('dialogUntitled'),
              message: deleteErrorMessage(t, error),
            })
          }
          if (mountedRef.current) {
            setDeleteProgress({ done: index + 1, total: targets.length })
          }
        }
        let refreshFailed = false
        if (typeof refreshSessions === 'function') {
          try {
            await refreshSessions()
          } catch (error) {
            refreshFailed = true
            if (typeof console !== 'undefined') console.warn('session-mover: session list refresh failed', error)
          }
        }
        if (!mountedRef.current) return
        setResult({ deleted, failures, refreshFailed, warningKeys: [...warningKeys] })
        setPhase('success')
      }

      const progressBar = h('div', {
        className: 'dsm-progress',
        role: 'progressbar',
        'aria-label': t('dialogProgressLabel'),
      }, h('div', { className: 'dsm-progress-bar' }))

      const progressPercent = deleteProgress.total > 0
        ? Math.min(100, Math.round((deleteProgress.done / deleteProgress.total) * 100))
        : 0
      const deletingProgressBar = h('div', {
        className: 'dsm-progress',
        role: 'progressbar',
        'aria-label': t('dialogProgressLabel'),
        'aria-valuemin': 0,
        'aria-valuemax': deleteProgress.total,
        'aria-valuenow': deleteProgress.done,
      }, h('div', {
        className: 'dsm-progress-bar dsm-progress-bar-determinate',
        style: { '--dsm-progress': `${progressPercent}%` },
      }))

      const warningBox = h('div', {
        id: 'dsm-cleanup-warning',
        className: 'dsm-warning-box',
      }, t('cleanupWarning'))

      const candidateItems = candidates.map((candidate) => {
        const location = candidate.workspaceTitle || t('dialogUngrouped')
        const metaParts = [t('dialogCurrentLocationValue', { location })]
        if (typeof candidate.createdAt === 'number' && Number.isFinite(candidate.createdAt)) {
          try { metaParts.push(new Date(candidate.createdAt).toLocaleDateString()) } catch {}
        }
        const tags = []
        if (candidate.partialReply) tags.push('cleanupPartialReply')
        if (candidate.archived) tags.push('cleanupArchived')
        if (candidate.pinned) tags.push('cleanupPinned')
        return h('label', { key: candidate.sessionId, className: 'dsm-cleanup-item' },
          h('input', {
            type: 'checkbox',
            checked: selected.has(candidate.sessionId),
            disabled: deleting,
            'aria-label': candidate.title || t('dialogUntitled'),
            onChange: () => { toggleCandidate(candidate.sessionId) },
          }),
          h('div', { className: 'dsm-cleanup-content' },
            h('div', { className: 'dsm-cleanup-title' }, candidate.title || t('dialogUntitled')),
            candidate.preview
              ? h('div', { className: 'dsm-cleanup-preview' }, candidate.preview)
              : null,
            h('div', { className: 'dsm-cleanup-meta' }, metaParts.join(' · ')),
            tags.length > 0
              ? h('div', { className: 'dsm-tags' },
                tags.map(tag => h('span', { key: tag, className: 'dsm-tag' }, t(tag))))
              : null))
      })

      const readyBody = h(React.Fragment, null,
        h('p', { id: 'dsm-cleanup-description', className: 'dsm-description' }, t('cleanupDescription')),
        h('div', { className: 'dsm-body' },
          deleting
            ? h('div', { className: 'dsm-loading' },
              h('span', null, t('cleanupDeleting', {
                done: deleteProgress.done,
                total: deleteProgress.total,
              })),
              deletingProgressBar)
            : null,
          warningBox,
          scanMeta.skipped > 0
            ? h('p', { className: 'dsm-note' }, t('cleanupSkipped', { count: scanMeta.skipped }))
            : null,
          candidates.length === 0
            ? h('div', { className: 'dsm-empty' }, t('cleanupEmpty'))
            : h(React.Fragment, null,
              h('div', { className: 'dsm-cleanup-head' },
                h('span', { className: 'dsm-label' }, t('cleanupSelected', { count: selectedCount })),
                h('button', {
                  type: 'button',
                  className: 'dsm-link',
                  disabled: deleting,
                  onClick: () => { toggleAll() },
                }, t(allSelected ? 'cleanupClearAll' : 'cleanupSelectAll'))),
              h('div', {
                className: 'dsm-cleanup-list',
                role: 'group',
                'aria-label': t('cleanupTitle'),
              }, candidateItems),
              h('label', { className: 'dsm-check' },
                h('input', {
                  type: 'checkbox',
                  checked: acknowledged,
                  disabled: deleting,
                  onChange: (event) => { setAcknowledged(event.target.checked) },
                }),
                h('span', null, t('cleanupAcknowledge'))))))

      const successHasFailures = result !== null && result.failures.length > 0
      const successTitleKey = successHasFailures
        ? (result.deleted === 0 ? 'cleanupFailedTitle' : 'cleanupPartialTitle')
        : 'cleanupSuccessTitle'
      const successBody = result === null ? null : h('div', { className: 'dsm-success' },
        h('span', {
          className: 'dsm-success-icon' + (successHasFailures ? ' dsm-failure-icon' : ''),
        }, successHasFailures ? warningIcon() : successIcon()),
        h('div', { className: 'dsm-success-body' },
          h('p', {
            id: 'dsm-cleanup-success-text',
            className: 'dsm-success-text',
          }, t('cleanupSuccessBody', { deleted: result.deleted })),
          (result.warningKeys ?? []).length > 0
            ? h('div', { className: 'dsm-warning-box' },
              h('div', null, t('cleanupPartialWarning')),
              ...(result.warningKeys ?? []).map(key => h('p', { key, className: 'dsm-warning' }, t(key))))
            : null,
          result.failures.length > 0
            ? h('div', { className: 'dsm-warning-box' },
              h('div', null, t('cleanupFailed', { failed: result.failures.length })),
              h('ul', { className: 'dsm-failure-list' },
                result.failures.map(failure => h('li', { key: failure.sessionId },
                  `${failure.title}: ${failure.message}`))))
            : null,
          result.refreshFailed
            ? h('p', { className: 'dsm-warning' }, t('cleanupRefreshFailed'))
            : null))

      let footer
      if (phase === 'success') {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            onClick: () => { closeCleanup() },
          }, t('dialogDone')),
          result !== null && result.failures.length > 0
            ? h('button', {
              type: 'button',
              className: 'dsm-btn dsm-btn-primary',
              onClick: () => {
                setResult(null)
                setPhase('loading')
                setReloadToken(value => value + 1)
              },
            }, t('cleanupRescan'))
            : null)
      } else if (phase === 'error') {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            onClick: () => { closeCleanup() },
          }, t('dialogClose')),
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-primary',
            onClick: () => {
              setLoadError(null)
              setReloadToken(value => value + 1)
            },
          }, t('dialogRetry')))
      } else if (phase === 'ready' && candidates.length === 0) {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            onClick: () => { handleClose() },
          }, t('dialogClose')))
      } else {
        footer = h('div', { className: 'dsm-footer' },
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline',
            disabled: deleting,
            onClick: () => { handleClose() },
          }, t('dialogCancel')),
          h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-outline dsm-btn-danger',
            disabled: deleting || selectedCount === 0 || !acknowledged,
            onClick: () => { void startCleanup() },
          }, deleting
            ? t('cleanupDeleting', { done: deleteProgress.done, total: deleteProgress.total })
            : t('cleanupDelete', { count: selectedCount })))
      }

      let statusText = ''
      if (phase === 'loading') {
        statusText = t('cleanupLoading')
      } else if (phase === 'deleting') {
        statusText = t('cleanupDeleting', { done: deleteProgress.done, total: deleteProgress.total })
      } else if (phase === 'error') {
        statusText = loadErrorText ?? ''
      } else if (phase === 'success') {
        statusText = t('cleanupSuccessBody', { deleted: result?.deleted ?? 0 })
        if (result !== null && (result.warningKeys ?? []).length > 0) {
          statusText += ' ' + t('cleanupPartialWarning') + ' '
            + (result.warningKeys ?? []).map(key => t(key)).join(' ')
        }
        if (result !== null && result.failures.length > 0) {
          statusText += ' ' + t('cleanupFailed', { failed: result.failures.length })
        }
        if (result !== null && result.refreshFailed) {
          statusText += ' ' + t('cleanupRefreshFailed')
        }
      } else if (phase === 'ready') {
        const parts = [
          candidates.length === 0
            ? t('cleanupEmpty')
            : t('cleanupFound', { count: candidates.length }),
        ]
        if (scanMeta.skipped > 0) parts.push(t('cleanupSkipped', { count: scanMeta.skipped }))
        if (selectedCount > 0) parts.push(t('cleanupSelected', { count: selectedCount }))
        statusText = parts.join(' ')
      }

      return h(React.Fragment, null,
        h('style', null, STYLE),
        h('div', {
          className: 'dsm-root',
          role: 'presentation',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) handleClose()
          },
        },
        h('div', { className: 'dsm-mask', 'aria-hidden': true, onClick: handleClose }),
        h('div', {
          ref: dialogRef,
          className: 'dsm-dialog',
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': 'dsm-cleanup-title',
          'aria-describedby': phase === 'success'
            ? 'dsm-cleanup-success-text'
            : phase === 'ready' || deleting
              ? 'dsm-cleanup-description dsm-cleanup-warning'
              : 'dsm-cleanup-description',
          'aria-busy': phase === 'loading' || deleting,
          tabIndex: -1,
        },
        h('div', { className: 'dsm-header' },
          h('h2', { id: 'dsm-cleanup-title', className: 'dsm-title' },
            phase === 'success' ? t(successTitleKey) : t('cleanupTitle')),
          h('button', {
            type: 'button',
            className: 'dsm-close',
            'aria-label': t('dialogClose'),
            disabled: deleting,
            'data-dsm-autofocus': '',
            onClick: () => { handleClose() },
          }, closeIcon())),
        h('div', { className: 'dsm-sr-only', role: 'status', 'aria-live': 'polite' }, statusText),
        phase === 'success' ? successBody : null,
        phase === 'loading'
          ? h(React.Fragment, null,
            h('p', { id: 'dsm-cleanup-description', className: 'dsm-description' }, t('cleanupDescription')),
            h('div', { className: 'dsm-body' },
              h('div', { className: 'dsm-loading' },
                h('span', null, t('cleanupLoading')),
                progressBar)))
          : null,
        phase === 'error'
          ? h(React.Fragment, null,
            h('p', { id: 'dsm-cleanup-description', className: 'dsm-description' }, t('cleanupDescription')),
            h('div', { className: 'dsm-body' },
              h('div', { className: 'dsm-error', role: 'alert' }, loadErrorText)))
          : null,
        phase === 'ready' || deleting ? readyBody : null,
        footer)))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        closeMover()
        closeDelete()
        closeCleanup()
        const refreshSessions = () => {
          const sessions = ctx.get('sessions')
          return sessions === undefined ? Promise.resolve() : sessions.refresh()
        }
        const isCurrentSession = (sessionId) => {
          const sessions = ctx.get('sessions')
          if (sessions === undefined) return false
          try {
            return (sessions.retainInfo(sessionId)?.getSnapshot()?.retainedBy?.mainView ?? 0) > 0
          } catch {
            return false
          }
        }
        const getCurrentSessionId = () => {
          const sessions = ctx.get('sessions')
          if (sessions === undefined) return null
          try {
            const byId = sessions.list.getSnapshot().byId
            for (const row of Object.values(byId)) {
              if ((row.retainedBy?.mainView ?? 0) > 0) return row.id
            }
          } catch {}
          return null
        }
        ctx.effect(() => ctx.locale.register(NS, 'zh', ZH), 'session-mover: zh dictionary')
        ctx.effect(() => ctx.locale.register(NS, 'en', EN), 'session-mover: en dictionary')

        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'session-workspace-mover-cleanup',
          order: 10,
          locale: NS,
          inject: () => ({
            openCleanup,
            canUseCleanup: ctx.get('sessions') !== undefined,
          }),
        }, CleanupFooterAction))

        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item',
          id: 'session-workspace-mover',
          order: 550,
          locale: NS,
          inject: () => ({ openMover }),
        }, MenuEntry))

        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item',
          id: 'session-workspace-mover-delete',
          order: 560,
          locale: NS,
          inject: () => ({ openDelete }),
        }, DeleteMenuEntry))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-workspace-mover-dialog',
          order: 100,
          locale: NS,
          inject: () => ({
            openSession: (sessionId) => {
              const workspace = ctx.get('uiWorkspace')
              if (workspace === undefined) return false
              workspace.openSession(sessionId)
              return true
            },
            canOpenSession: () => ctx.get('uiWorkspace') !== undefined,
            refreshSessions,
          }),
        }, MoverOverlay))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-workspace-mover-delete-dialog',
          order: 101,
          locale: NS,
          inject: () => ({
            refreshSessions,
            isCurrentSession,
          }),
        }, DeleteOverlay))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-workspace-mover-cleanup-dialog',
          order: 102,
          locale: NS,
          inject: () => ({ refreshSessions, isCurrentSession, currentSessionId: getCurrentSessionId }),
        }, CleanupOverlay))
      },
    }
  },
})
