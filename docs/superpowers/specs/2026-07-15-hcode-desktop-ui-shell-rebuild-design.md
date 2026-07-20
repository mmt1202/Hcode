# HCode Desktop 成熟客户端功能直接迁移设计

## 1. 架构

正式客户端保持 `codex-rs/apps/hcode-desktop`。AionUi 是主要成熟前端代码来源，Reasonix、cdesktop、Accomplish、Cline 和 Continue 按功能补充。迁移组件后，统一替换其数据源为现有 HCode app-server Runtime；不迁移任何参考项目 Core、Provider Runtime、数据库后端或执行内核。

## 2. 迁移方式

- 复制成熟组件、样式、hooks 和纯 UI 工具，不照着重新实现。
- 每个功能先进入独立 Feature 目录，再由中央集成层接入 AppShell。
- 参考项目的业务 hooks 改为 HCode controller interface。
- 现有 `src/app-server`、生成协议、stores 和 Electron Runtime 是唯一真实数据主链路。
- 需要新增依赖时由主任务统一修改 `package.json`，并检查是否已有等价依赖。

## 3. 功能域

### 项目与任务

直接迁移项目树、任务列表、搜索、状态徽标和上下文菜单。一个 cwd 是一个项目，thread 是项目下任务；未发送首条消息前不显示任务。

### 时间线与 Composer

直接迁移成熟消息列表、Markdown、流式状态、工具卡和 SendBox。接入真实 turn/start、turn/steer、interrupt、模型、推理强度、审批、Files、Skills 和附件。

### 工作区工具

直接迁移文件树、预览、结构化 Diff、审核、终端和可调整 Inspector。命令只控制 app-server command/exec，文件写入只走 Patch。

### 设置与扩展

直接迁移设置导航、表单和保存反馈，接入 Provider、Secrets、Models、MCP、Skills、Plugins、Memory 和权限 API。

### Bot 与自动化

直接迁移 Bot、Channel 和 Scheduled Tasks UI，接入 HCode Bot Gateway 和真实任务创建；Secret 不回显明文。

## 4. 并行与集成

六个功能域分别写入独立目录。主任务独占中央 Store、Runtime、AppShell、路由、依赖和 Electron 主进程，负责把并行产物逐个接入并消除重复状态。

## 5. 非目标

- 不整体 Fork AionUi 建立新客户端项目。
- 不重写 HCode CLI、Core 或 app-server。
- 不复制参考项目后端。
- 不以 Mock、静态页面或假按钮代替真实链路。
- 不为了追求代码整洁先重构无关模块。

