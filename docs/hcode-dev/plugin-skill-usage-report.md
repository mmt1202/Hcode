# 插件、Skills 与 MCP 使用报告

## 已使用 Skills

- `superpowers:test-driven-development`: 用于先写 detector 测试并确认红灯。
- `superpowers:verification-before-completion`: 用于完成前要求新鲜验证证据。
- `superpowers:writing-plans`: 已读取其约束；本轮没有生成独立长计划，避免阻塞自动执行。
- `harmonyos-development`: 用于确认 HarmonyOS/ArkTS/DevEco 工程识别边界和术语。
- `path-types`: 用于确认新增 path-bearing API 使用 `PathBuf`、`Path` 的本地路径边界。

## MCP 资源快照

`list_mcp_resources` 显示当前可用资源:

- `windows-cli`: `cli://currentdir`、`ssh://config`、`cli://config`。
- `xcodebuildmcp`: `xcodebuildmcp://devices`、`xcodebuildmcp://doctor`、`xcodebuildmcp://session-status`、`xcodebuildmcp://simulators`。

`list_mcp_resource_templates` 当前为空。

## 当前未使用能力

- Context7/Find Docs: 本轮主要基于本地需求和源码，不涉及外部库 API 语法查询。
- GitHub: 未创建 PR、未 push、未提交 commit。
- Browser/Computer/Figma/Netlify/iOS/Android 测试插件: 当前 P0/P1 不需要。

## 使用策略

- P0/P1 使用本地源码、fixtures 和 Rust 测试闭环。
- 后续 P2 涉及 hvigor、ohpm、hdc、hilog 命令语义时，再优先使用 Context7/Find Docs 查询官方资料。
- 后续 P4 桌面端 UI 或 app-server 协议变化时，再按需使用 Browser/Figma/GitHub 技能。
