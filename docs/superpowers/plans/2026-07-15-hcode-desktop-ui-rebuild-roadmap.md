# HCode Desktop 成熟功能并行迁移计划

**Goal:** 保持现有 HCode 客户端和 Core，通过直接迁移 Agentcode 成熟客户端代码补齐全部客户端功能。

**Architecture:** 六个并行 Feature 使用互斥目录，主任务统一负责现有 Runtime、Store、AppShell 和 Electron 接线。开发阶段先完成代码，不频繁运行测试或全量构建。

## P0：并行功能迁移

- [ ] UI-001 项目、任务、侧边栏、搜索与任务菜单 → `features/project-navigation/`
- [ ] UI-002 时间线、Composer、附件、模型、推理和审批 → `features/conversation-workspace/`
- [ ] UI-003 文件、预览、Diff、审核、终端和 Inspector → `features/workspace-tools/`
- [ ] UI-004 设置、Provider、Models、Secrets、权限和外观 → `features/settings-mature/`
- [ ] UI-005 MCP、Skills、Plugins、Memory 和扩展管理 → `features/extensions-center/`
- [ ] UI-006 Bot、自动化、定时任务、通知和后台状态 → `features/automation-bot/`

## P1：中央 Runtime 与接线

- [ ] INT-001 建立统一 UI controller 类型，禁止 Feature 直接依赖参考项目 Runtime。
- [ ] INT-002 将现有项目/thread 状态映射到项目任务导航。
- [ ] INT-003 将 turn/item/approval 通知映射到成熟时间线和 Composer。
- [ ] INT-004 将 Diff、文件和 command/exec 接入工作区工具。
- [ ] INT-005 将 config、Provider、Secrets、MCP、Skills、Plugins、Memory 接入设置和扩展中心。
- [ ] INT-006 将 Bot Gateway、automation 和通知接入对应页面。
- [ ] INT-007 修改 AppShell、路由和菜单，移除被替代的简陋页面。
- [ ] INT-008 统一依赖、主题、图标、品牌、响应式和动画。

## P2：HCode 专属能力

- [ ] HMY-001 将项目分析、工具链、诊断、设备、hilog 和 Docs 接入新 Inspector。
- [ ] HMY-002 将迁移、AppGallery、WebView 和视频能力接入任务、Diff 和 Composer。
- [ ] HMY-003 保证 hvigor、ohpm、hdc、hilog 仍通过 Codex Exec/Approval/Sandbox。

## P3：桌面生命周期与发行

- [ ] REL-001 补齐窗口菜单、托盘、深链接、通知、更新和卸载交互。
- [ ] REL-002 清理 Mock、seed、假按钮、重复页面和参考项目 Runtime 残留。
- [ ] REL-003 集中完成类型检查、生产构建、Runtime staging 和 Windows 安装包。

## 当前执行状态

- UI-001 至 UI-006：已分配并行 Worker，进行中。
- 主任务当前：修正文档并准备 INT-001 中央 UI controller。

