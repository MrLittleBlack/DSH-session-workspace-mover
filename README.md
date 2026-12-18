# 工作区工具箱

轻量级 DSH 工作区工具箱：在 DSH 侧边栏的对话菜单中迁移或永久删除对话，并在侧边栏底部清理误发的空对话。

## 安装

这是一个 DSH bundle 插件，目前不通过 npm 发布。请先将本仓库克隆或下载到本地，然后在 DSH 的 **Plugins** 页面使用 **Add plugin** 选择插件目录；也可以让 Host 执行 `plugin_manager` 的 `install_bundle` 动作，将 `target` 设为插件目录的绝对路径。不要手动修改 profile 的 `package.json`。

安装或更新后，按 DSH 的提示刷新页面即可在对话菜单看到 **迁移到工作区…** 和 **永久删除…**。

## 迁移对话

1. 在侧边栏找到要迁移的对话，打开它的 **…** 菜单或右键菜单。
2. 选择 **迁移到工作区…**。
3. 在对话框中选择目标工作区，然后点击 **迁移**。
4. 对话会出现在目标工作区。迁移完成后可以点击 **打开新对话**。

运行中的对话、包含运行中子代理/后台任务/定时任务的对话需要先停止，才能迁移。子代理和侧边对话不支持迁移。

### 迁移行为

- DSH 的工作区归属由会话头中不可改写的 `cwd` 决定，所以迁移会创建一个包含完整事件历史的新会话，会话 ID 会改变。
- 原对话会被归档；如果它原本属于某个工作区，会保留在该工作区的归档列表中；如果原本未分组，则留在未分组归档中。已经归档的原对话仍保持归档。
- 如果原对话在迁移前已经归档，新对话也会保持归档状态，可以在目标工作区的归档列表中找到。
- 标题、模型选择、已生成的内容、工具调用、附件引用等都保存在会话日志里，会随完整历史一起复制。
- 正在运行的会话会被拒绝，避免复制到不完整的历史。后台作业、运行中的子代理和定时任务也会被视为活动工作。
- 目标工作区的目录必须存在。迁移失败时不会故意删除原对话；如果新副本已经创建但原对话无法归档，新副本会被隐藏归档。
- DSH v4 的会话存储格式要求当前代的 DeepSeek 日志投递标记指向会话自身。复制日志时，插件会把 `session-log-deepseek/delivery-accepted` 事件中的会话 ID 改写为新会话 ID，并把继承的 `session/end-seed` 标记改为普通标记，使新会话可以正常读取。

## 永久删除对话

1. 打开对话的 **…** 菜单或右键菜单。
2. 选择 **永久删除…**。
3. 阅读确认提示，勾选确认项后点击 **永久删除**。

删除不可恢复。确认后，插件会先停止该对话的活动工作，然后清理：

- 会话日志目录（包含当前 JSONL 存储的全部格式代际）
- 投影缓存记录及该会话的无效记录备份
- 以该会话为投递目标的定时任务
- 工作区成员、归档和固定引用
- 自动恢复标记
- 仅被该对话引用的图片和文件附件（引用计数也包含其他活动会话中已上传但尚未发送的暂存附件）；如果删除了图片附件，会清空共享的 request-image 缓存（之后按需重建）
- `DSH_HOME/backups` 下名称包含该会话 ID 的备份目录

如果删除的是当前打开的对话，确认后主视图会关闭，但删除对话框会保留结果。永久删除 **不会** 删除：工作区中创建的文件、其他子会话或分支对话、已经上传到 DeepSeek 的日志或附件内容，以及仅把该会话列为创建者/编辑者、但投递目标是其他会话的定时任务。历史自动恢复报告中也可能保留该会话 ID 的引用。

限制：

- 仅支持 JSONL 会话存储后端；SQLite 等共享数据库后端会拒绝永久删除。
- 当前正在运行的对话会先被关闭；如果插件无法定位并关闭它的 Agent，操作会中止并要求重启 DSH 后再试。
- 如果启用了内容搜索 SQLite 索引，它会在下一次检索时自行清理已删除会话的条目；插件不直接修改该共享索引数据库。

## 清理空对话

侧边栏底部有一个 **清理空对话** 入口。它会扫描并列出符合以下所有条件的对话：

- 你只发送了一条真实用户消息，然后手动中止了该轮；
- 没有完成的 AI 回复（可能有一个被中断的部分回复）；
- 没有工具调用；
- 之后没有继续发送消息，也没有运行中的任务；
- 当前打开的对话不会出现在列表中。

从其他对话复制或继承的 seeded/fork 对话也不会列出。如果某个对话在停止前已经显示了部分 AI 回复，那部分内容也会一并删除；列表中会用“AI 已部分回复”标记这类对话。

勾选要删除的对话，确认后点击删除。每个对话都会走与 **永久删除…** 相同的清理流程。列表中会显示标题、首条消息预览、工作区/未分组、创建日期，以及“已归档”“已固定”“AI 已部分回复”等提示，方便确认。

这个功能不会清理：

- 空白的新对话（没有用户消息）；
- 已经完成 AI 回复的对话；
- 多轮对话或中止后继续过的对话；
- 有工具调用的对话；
- 从其他对话复制或继承的 seeded/fork 对话；
- 无法读取或无法检查状态的对话（会被跳过并在界面提示数量）。

清理前请确认列表中的都是误发后放弃的对话，删除不可恢复。

## Agent 工具

插件注册了两个工具：

- `move_session(session_id, workspace)`：把空闲对话迁移到目标工作区。
- `delete_session(session_id)`：永久删除对话；不能删除当前对话自身。

## English

**Workspace toolbox** — moves and permanently deletes conversations from the conversation menu, and cleans up abandoned empty chats from the sidebar footer.

### Installation

This is a DSH bundle plugin and is not currently published on npm. Clone or download this repository, then use **Plugins** > **Add plugin** in DSH and select the plugin directory. Alternatively, run the `plugin_manager` `install_bundle` action with `target` set to the absolute path of the plugin directory. Do not edit the profile's `package.json` manually.

After installation or update, refresh the DSH page as prompted to see **Move to workspace…** and **Delete permanently…** in the conversation menu.

### Move

1. Open the **…** or context menu of a conversation in the sidebar.
2. Choose **Move to workspace…**.
3. Choose the target workspace, then click **Move**.
4. Click **Open conversation** after the move to open the new conversation.

Workspace membership follows the immutable `cwd` in the Session header, so a move creates a new Session containing the complete event history. The Session ID changes. The original is archived; if it was in a Workspace, it stays in that Workspace's archived list, and if it was ungrouped, it stays in the ungrouped archive. If the original was already archived before the move, the new conversation is archived too and appears in the target Workspace's archived list. Active conversations, including running subagents, background jobs, and scheduled tasks, are refused. Subagent and side conversations cannot be moved.

The v4 session format requires current-generation DeepSeek log delivery markers to name the Session itself. The move rewrites `session-log-deepseek/delivery-accepted` event IDs to the new Session ID and converts inherited `session/end-seed` markers to ordinary ones so the new Session is readable.

### Delete permanently

1. Open the conversation’s **…** or context menu.
2. Choose **Delete permanently…**.
3. Read the confirmation, check the acknowledgement, and click **Delete permanently**.

Deletion is irreversible. The plugin stops active work and removes the session log directory, projection cache record and its invalid-record backups, scheduled tasks targeting the Session, workspace/archive/pin references, auto-resume marker, image and file attachments used only by this conversation, and backup directories under `DSH_HOME/backups` named with the Session ID. Attachment reference counting also includes uploads staged in other live conversations but not yet sent. Deleting an image attachment also clears the shared request-image cache, which is rebuilt on demand.

Deleting the currently open conversation closes its main view; the delete dialog remains with the result. It does not delete files created in workspaces, other child or forked conversations, logs or attachments already uploaded to DeepSeek, or scheduled tasks whose only relation to the Session is as creator/editor. Historical auto-resume reports may retain the Session ID.

Limitations:

- Only the JSONL session-persistence backend is supported. Shared-database backends such as SQLite are refused.
- A live conversation is closed first. If the plugin cannot locate and close its Agent, deletion stops and asks you to restart DSH.
- A content-search SQLite index, if enabled, drops the removed Session on its next search; the plugin does not edit that shared index database.

### Clean up empty chats

A **Clean up empty chats** action is available in the sidebar footer. It lists conversations only when all of these are true:

- you sent one real user message and then manually stopped that turn;
- there is no completed AI reply (there may be one interrupted partial reply);
- there are no tool calls;
- there are no later messages and no running work;
- the currently open conversation is not listed.

Conversations copied or inherited from another conversation (seeded/fork sessions) are also not listed. If a conversation had already shown part of an AI reply before it was stopped, that partial content is also deleted; the “Partial AI reply” badge marks these rows.

Select the conversations to delete, acknowledge the irreversible action, and delete. Each item uses the same permanent-deletion cleanup as **Delete permanently…**. Each row shows its title, first-message preview, workspace/ungrouped location, creation date, and badges such as Archived, Pinned, and Partial AI reply.

The cleanup does not include:

- blank conversations with no user message;
- conversations with a completed AI reply;
- conversations with multiple turns or continued after the abort;
- conversations with tool calls;
- conversations copied or inherited from another conversation (seeded/fork sessions);
- conversations whose logs or status cannot be read (they are skipped and counted in the dialog).

Confirm that every listed conversation is one you intentionally abandoned; deletion cannot be undone.

### Agent tools

- `move_session(session_id, workspace)`: move an idle conversation to the target Workspace.
- `delete_session(session_id)`: permanently delete a conversation; it cannot delete the current conversation itself.

## 参与 / Contributing

欢迎在 GitHub 提交 issue 和 pull request。这个插件会直接操作 DSH 的本地会话数据；修改迁移或永久删除逻辑时，请先用合成测试会话验证，并保留代码中的安全校验。

Issues and pull requests are welcome. This plugin directly manipulates local DSH session data; when changing migration or permanent deletion, test with synthetic sessions first and preserve the safety checks in the code.

## 兼容性 / Compatibility

已在 DSH 0.3.0-rc.4 上验证（插件 1.1.0）；`engines.dsh` 下界为 0.3.0-rc.2。插件使用了少数 DSH 内部运行时方式和事件语义（关闭运行中的 Agent、统计暂存上传引用、判断清理空对话）；DSH 升级后可能需要适配。

Verified with DSH 0.3.0-rc.4 (plugin 1.1.0); the `engines.dsh` lower bound is 0.3.0-rc.2. The plugin uses a few internal DSH runtime behaviors and event semantics (closing live Agents, counting staged upload references, and classifying cleanup candidates), so a DSH upgrade may require maintenance.

## License / 许可证

MIT License. See [LICENSE](./LICENSE).

MIT 许可证，详见 [LICENSE](./LICENSE).
