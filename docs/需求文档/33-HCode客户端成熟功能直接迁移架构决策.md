# HCode 客户端成熟功能直接迁移架构决策

文档版本：v2.0  
决策日期：2026-07-15  
决策状态：已确认，立即生效

## 1. 最终决策

HCode 保持现有工程结构不变：

- 正式客户端继续使用 `codex-rs/apps/hcode-desktop`。
- HCode CLI、Codex/HCode `codex-rs` Core、app-server 和现有协议保持不变。
- 不新建第二个 HCode Desktop 工程，不整体 Fork AionUi 替换现有客户端。
- 从 `Agentcode/` 中的成熟客户端直接复制可复用的前端代码到现有客户端，再完成 HCode 品牌、数据类型、状态和 Runtime 接口适配。
- 不在现有客户端中照着参考项目重新写一遍已经成熟的组件。

本决策替代此前短暂形成的“AionUi 整体 Fork 到根目录 `hcode-desktop/`”方案。

## 2. 参考项目分工

| 来源 | 直接迁移的客户端能力 | 不迁移 |
|---|---|---|
| `Agentcode/AionUi-main` | Electron 成熟交互、对话、Composer、设置、文件预览、Diff、MCP、Bot、定时任务、主题和组件 | AionCore、Provider 执行链、服务端和第二状态源 |
| `Agentcode/DeepSeek-Reasonix-main-v2` | Composer 菜单、模型/推理、Provider、用量、任务菜单和 Bot 局部交互 | Wails、Go Core、Go bindings |
| `Agentcode/cdesktop` | 项目/任务侧栏、工作区、Diff、终端、文件和审核体验 | backend、多 CLI Core 编排和数据库 |
| `Agentcode/Accomplish` | 自动化、连接器、通知和任务状态交互 | 自有 Agent Core |
| `Agentcode/Cline`、`Continue` | MCP、Skills、上下文、扩展和工具交互 | 各自 Runtime |

复制代码时必须保留适用的许可证和归属声明，并记录源文件到目标文件的映射。

## 3. 目标架构

```text
codex-rs/apps/hcode-desktop（唯一正式客户端）
├── 现有 Electron 壳和 HCode Runtime
├── 直接迁移的成熟 UI Feature
│   ├── 项目与任务
│   ├── 时间线与 Composer
│   ├── 文件、Diff、终端与 Inspector
│   ├── 设置中心
│   ├── MCP、Skills、Plugins 与 Memory
│   └── Bot、自动化与通知
├── HCode UI Controller / Adapter
└── 现有 app-server WebSocket/JSON-RPC Runtime
    └── HCode/Codex app-server
        └── codex-rs Core（唯一 Core）
```

## 4. 直接迁移规则

每个功能按以下顺序执行：

1. 在 `Agentcode/` 中选择完成度最高的客户端实现。
2. 复制组件、样式、hooks 和纯客户端工具到独立 HCode Feature 目录。
3. 删除或替换对原项目 Store、RPC、数据库、Go binding 和 Agent Runtime 的依赖。
4. 用 props/controller 接口连接现有 HCode app-server Runtime。
5. 将用户可见品牌和术语替换为 HCode、项目、任务。
6. 接入现有 AppShell、导航和设置入口。
7. 不使用 Mock、静态列表、假按钮或伪造运行状态补齐缺失数据。

## 5. 并行开发边界

为避免冲突，成熟功能迁移分为六个独立写入域：

| 任务 | 目标目录 | 主要来源 |
|---|---|---|
| 项目、任务、侧边栏和搜索 | `src/features/project-navigation/` | AionUi、cdesktop |
| 时间线、Composer 和附件 | `src/features/conversation-workspace/` | AionUi、Reasonix |
| 文件、Diff、终端和 Inspector | `src/features/workspace-tools/` | AionUi、cdesktop |
| 设置、Provider、Models 和 Secrets | `src/features/settings-mature/` | AionUi、Reasonix |
| MCP、Skills、Plugins 和 Memory | `src/features/extensions-center/` | AionUi、Cline、Continue |
| Bot、自动化和定时任务 | `src/features/automation-bot/` | AionUi、Accomplish |

并行任务不得修改 `App.tsx`、`AppShell.tsx`、中央 Store、app-server Runtime、`package.json` 或后端。中央接线、依赖合并和冲突处理由主任务统一完成。

## 6. Runtime 边界

- 所有对话和任务来自现有 app-server thread/turn/item。
- 所有命令通过 Codex Exec/Approval/Sandbox。
- 所有文件修改通过 Patch 和文件审批。
- 所有 Provider 和模型调用通过 Codex/HCode Provider 主链路。
- Secret 只使用安全引用或系统安全存储。
- 参考项目的 Store 只能保留纯 UI 状态，不能成为任务事实源。

## 7. 完成标准

- 现有 HCode 客户端具备成熟的项目、任务、对话、设置、Diff、自动化、MCP、Skills、Plugins、审核和文件能力。
- 迁入组件连接真实 HCode Runtime，不存在假按钮和静态数据。
- 客户端不存在 AionCore、Reasonix Go Core 或其他第二 Core。
- 项目/任务语义正确，未物化任务不显示，时间线无重复回复。
- Composer、审批、Diff、终端、文件、扩展和自动化形成真实闭环。
- 用户可见界面统一为 HCode 品牌，并保持成熟客户端的响应式、主题、动画和键盘体验。

