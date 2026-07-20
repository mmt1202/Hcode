# Migration Runtime Mature

MIG-021~032 的可挂载桌面迁移工作台。集中集成方负责构造 `MigrationRuntimeMethods`，将现有 `hcodeMigration/plan`、`hcodeMigration/generate`、`hcodeMigration/buildFeedback` 方法注入 `createMigrationRuntimeController`，再挂载 `MigrationRuntimeWorkbench`。

唯一允许的写入入口是可选的 `MigrationPatchBridge.submit`。未注入 bridge 时工作台保持预览能力，但提交按钮为 unavailable；controller 会在调用 bridge 前拒绝绝对路径、空路径段和 `..` 路径穿越。bridge 返回 `pending` 只表示进入既有 Patch/approval 流，不代表文件已写入。

构建输出必须来自外部既有 approval/exec 流。工作台本身不执行命令，`buildFeedback.succeeded` 只展示服务端对所粘贴输出的分析结果；未提供输出时显示 `notExecuted`，不会伪造成功。

视觉/交互审阅状态和备注仅存在于组件内存状态，供宿主后续接入真实持久化；当前模块不会把它们写入工程或浏览器存储。
