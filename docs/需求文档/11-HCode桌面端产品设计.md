# HCode Desktop / Studio 产品设计

## 定位

HCode Desktop 是面向 HarmonyOS 开发的 Codex Desktop-like Agent 工作台。

## 已确认客户端架构

HCode Desktop 保持 `codex-rs/apps/hcode-desktop` 为正式客户端，直接从 `Agentcode/AionUi-main` 等成熟项目迁移客户端功能，不建立第二个客户端工程，也不照着重新实现。

- 客户端主体：现有 HCode Electron + React + TypeScript 桌面工程。
- 唯一后端：HCode `codex-rs` / Codex Agent Core。
- 通信层：继续使用现有 HCode app-server Runtime，并为迁入组件提供统一 Controller。
- 交互标准：Reasonix 只作为 Composer、Provider、用量、Bot 和局部交互参考，不引入 Wails/Go Core。
- 迁移策略：直接复制 AionUi、Reasonix、cdesktop 等项目的成熟前端组件并替换原 Runtime 依赖。
- 维护策略：记录源文件映射，保留适用的 LICENSE、NOTICE 和归属声明。

完整边界和验收标准见 `33-HCode客户端成熟功能直接迁移架构决策.md`。

## 核心页面

- 项目首页。
- Agent 任务列表。
- 当前任务执行时间线。
- 工具调用记录。
- Patch / Diff / Approval。
- 构建日志。
- Harmony 诊断报告。
- 项目分析报告。
- 迁移报告。
- Skill / MCP / 插件管理。
- 模型配置。

## Codex 桌面体验参考

HCode Desktop 应重点参考 Codex 多 Agent、并行任务、任务线程、diff review、approval、worktree 等体验。

## Reasonix 可参考体验

Reasonix 可作为补充参考：

- 任务模板。
- 多模型配置。
- 插件管理。
- 工作流入口。
- 团队协作入口。
- 远程任务入口。

Reasonix 不作为客户端工程底座；不得迁入其 Go Core、Wails bindings、Provider Runtime 或工具执行链。

## HCode 差异化面板

HCode 需要新增：

- Harmony 项目结构面板。
- ArkTS 错误诊断面板。
- hvigor 构建面板。
- hdc 设备面板。
- hilog 日志面板。
- 迁移复刻面板。
- AppGallery 上架检查面板。
