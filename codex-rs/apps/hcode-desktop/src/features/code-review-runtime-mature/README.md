# Code Review Runtime Mature

挂载：`<CodeReviewRuntimePanel threadId={threadId} request={request} bridge={bridge} />`。

模块始终调用 `thread/read`（`includeTurns: true`）读取真实任务与 Turn。`bridge` 必须由集中集成人员适配既有 diff、评论与 approval handler；未提供时，变更摘要、Diff、行内评论、补丁审批和分支/提交信息均显示 unavailable。键盘：`R` 刷新，`J/K` 在真实 diff 文件间切换。
