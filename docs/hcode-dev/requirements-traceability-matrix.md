# HCode 需求追踪矩阵（真实代码审计基线）

更新时间：2026-07-15  
审计依据：`31-HCode项目需求与进度总览.md`、`32-HCode全量功能需求清单.md`、`codex-rs/apps/hcode-desktop`、`codex-rs/app-server*` 与 Git 工作树。  
规则：只有实现、行为测试和真实桌面/设备验收三者具备时才可标记为完成；历史文档中的“完成”不构成证据。

## 审计结论

当前桌面端源码仍是早期 React 原型，并不满足历史文档所称的完整 UI 重建状态。主入口 [App.tsx](../../codex-rs/apps/hcode-desktop/src/features/layout/App.tsx) 仍显示调试 WebSocket 地址；[SideRail.tsx](../../codex-rs/apps/hcode-desktop/src/features/layout/SideRail.tsx) 使用“对话/线程”与 `prompt`/`confirm`；搜索和插件页是明确的“待接入后端”占位；Electron 壳尚未具备托盘、真实菜单、深链接、单实例与关闭到后台行为。以下矩阵以此为真实起点。

| 需求组 / ID | 真实实现文件 | 行为测试 | 当前验收证据 | 状态与下一步 |
|---|---|---|---|---|
| FND-001~012：单 Core、Runtime、事件、审批 | `app-server/`、`app-server-protocol/`、`apps/hcode-desktop/src/services/app-server/` | app-server 既有 JSON-RPC 测试；Desktop 无测试目录 | Runtime client 与 `thread/*`、`turn/*`、approval handler 存在 | 进行中：补 runtime 启动/握手/重连和事件去重真实验收 |
| DESK-001~020：窗口、导航、响应式、主题、可访问性 | `apps/hcode-desktop/electron/main.cts`、`src/features/layout/*`、`src/styles/global.css` | 无 Desktop 行为测试 | `release/win-unpacked/HCode.exe` 存在，但与源码功能不一致 | 进行中：重建桌面壳、Windows 控制、菜单/托盘、项目任务侧栏、响应式与动效 |
| TASK-001~035：项目、任务、时间线、Composer | `src/stores/*`、`src/features/threads/*`、`methods.ts` | 无 Desktop 行为测试 | 真实 `thread/start`、`turn/start/steer/interrupt` wrapper 存在；时间线仍可能重复 | 进行中：先完成项目→任务→时间线→Composer 单一真实链路 |
| WORK-001~018：Inspector、文件、Diff、终端 | `src/features/layout/Inspector.tsx`、`methods.ts` | 无 Desktop 行为测试 | app-server 方法包装存在，当前 Inspector 需逐项验证 | 进行中：将真实文件/Diff/终端事件接入新 Inspector |
| CONF-001~029：Provider、Secrets、设置 | `hcode-provider`、`hcode-secrets`、`hcode-bot`、`SettingsPage.tsx` | Rust/API 覆盖部分存在；Desktop 无测试 | HCode API 类型与方法 wrapper 存在 | 进行中：拆分设置页、接真实保存/错误状态、Windows 安全存储验收 |
| HMY-001~030：Harmony 全生命周期 | `hcode-harmony`、`hcode-tools`、`hcode-skills`、workflow processor、HCode panels | Rust crate/API 测试部分存在 | 分析、检测、诊断、迁移 API 存在；Desktop 工具执行闭环未证实 | 进行中：通过 Codex command/exec 完成真实工程闭环，不增加第二执行内核 |
| EXT-001~024：Skills/Knowledge/Docs/Plugins/MCP | `skills/hcode`、`knowledge/hcode`、`hcode-docs`、app-server API | Rust/API 覆盖部分存在 | Desktop 侧插件页为占位，不能标记完成 | 进行中：真实调用、状态、失败恢复与审计进入产品 UI |
| MIG-001~020：五类迁移 | `hcode-migration`、workflow processor、`MigrationPanel.tsx` | crate/API 测试部分存在 | 当前主要是识别、IR、规划与 skeleton 数据 | 进行中：Patch 审批写入、构建复验及五类样板工程 |
| AUTO-001~022：Bot 与自动化 | `hcode-bot`、bot processor、Desktop 设置 | Rust/API 覆盖部分存在 | 配置模型存在，真实 QQ/微信/飞书适配缺失 | 未闭环：平台适配、消息幂等、审批回传、重连验收 |
| REL-001~025：安装包、升级、质量 | `package.json`、`electron/main.cts`、`release/` | 无当前 Desktop 自动化测试 | 有历史 `win-unpacked`，仅含 `codex.exe`，不证明当前 UI/Runtime 可交付 | 进行中：修正 runtime staging、安装/升级/卸载、生产验收 |
| TEAM-001~015：团队与企业 | 上游基础类型与需求文档 | 无 HCode 产品实现 | 无真实 HCode 服务端/权限/远程执行器 | 规划期：个人版主链路完成后再启动 |
| NFR-001~012：可靠性、安全、性能、无假数据 | 贯穿所有模块 | 部分 Rust 测试 | `SideRail` 仍有占位页，违反 NFR-011 | 进行中：每个纵向切片补测试、真实 Runtime 证据与安全审计 |

## 当前执行顺序

1. Desktop 主壳与 Runtime：消除占位和双状态，完成项目→真实任务→时间线→审批→Composer。
2. Inspector、Diff、终端与 Harmony action 进入同一任务链路。
3. Provider/Secrets/Settings、Skills/MCP/Plugins 的真实配置闭环。
4. Harmony 真实工具链、迁移样板、Bot/自动化。
5. 发行、真实环境验收、更新本矩阵与 31/32 状态。

## 证据记录格式

每个关闭项必须新增一行：`需求 ID | 实现提交范围 | 测试命令及结果 | 真实环境步骤/截图/日志路径 | 日期`。没有该行不得把需求标记为完成。
