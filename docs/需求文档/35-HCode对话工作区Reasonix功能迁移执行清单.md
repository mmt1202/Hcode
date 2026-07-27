# HCode 对话工作区 Reasonix 功能迁移执行清单

版本：v1.0  
日期：2026-07-27  
状态：执行中  
目标客户端：`apps/hcode-desktop`  
参考客户端：`apps/DeepSeek-Reasonix/desktop/frontend`

## 1. 文档作用

本文档是 HCode 对话工作区后续开发的唯一执行清单。每个功能必须标明：

- Reasonix 是否已有可迁移源码。
- Reasonix 源码位置。
- HCode 中的目标实现位置。
- 需要复用的 Codex app-server / Core 能力。
- 当前真实状态。
- 可以判定完成的验收条件。

开发顺序严格按照本文档的里程碑执行。不能因为页面存在、按钮可见或存在未接线组件就标记完成。

## 2. 最终目标

HCode 对话工作区必须达到 Reasonix 的功能和交互成熟度，同时保留 Codex/HCode 单 Core：

```text
HCode Desktop React 工作区
        ↓
HCode Runtime Adapter
        ↓
Codex app-server v2
        ↓
Codex/HCode Agent Core
├── Tool loop
├── Exec
├── Apply Patch
├── Approval
├── Sandbox
├── MCP
└── Skills
```

最终必须真实跑通：

```text
打开项目
→ Agent 读取和搜索代码
→ 执行命令
→ 请求审批
→ 修改多个文件
→ 展示 Diff
→ 用户 Review
→ 构建失败后继续修复
→ 构建成功
→ 输出可追溯总结
```

## 3. 迁移边界

### 3.1 允许直接迁移

- Reasonix 的 React/TypeScript 对话组件。
- Reasonix 的 CSS 布局、动画和交互状态。
- `useController.ts` 中与时间线、事件合并、恢复、审批和任务控制相关的纯前端逻辑。
- Markdown、Mermaid、数学公式、图片查看、Diff、工具卡片、Todo 等独立组件。
- Reasonix 的交互语义、状态枚举和异常恢复策略。

迁移后必须：

- 使用 HCode 命名和设计 Token。
- 删除 Wails bindings 和 `app.*` 调用。
- 数据源替换为 HCode app-server v2。
- 不保留 Reasonix Provider、Go Controller、文件写入或命令执行逻辑。

### 3.2 不迁移

- Reasonix Go Agent Core。
- Reasonix Provider Runtime。
- Reasonix Wails 后端和 bindings。
- Reasonix 工具执行、Patch、文件写入和会话数据库。
- Reasonix Composer 整体。
- Reasonix “Hey，今天想创作什么？”空状态和建议卡片。

### 3.3 保留的 HCode 能力

- 现有 HCode Composer 外壳。
- Codex thread、turn、item 协议。
- Codex Exec、Patch、Approval、Sandbox。
- HCode Provider、Secrets、Harmony、MCP、Skills。
- Electron Runtime 启停和 app-server连接。

## 4. 状态与迁移类型

### 4.1 状态

| 状态 | 定义 |
|---|---|
| `未开始` | 没有接入当前正式工作区 |
| `进行中` | 已有代码，但主链路尚未闭环 |
| `部分完成` | 部分真实场景可用，仍缺清单中的关键行为 |
| `完成` | 已通过真实 Runtime 验收 |
| `阻塞` | 存在明确外部条件或上游缺陷 |

### 4.2 迁移类型

| 类型 | 定义 |
|---|---|
| `R-UI` | Reasonix React组件可直接迁移并适配HCode Token |
| `R-STATE` | 迁移Reasonix前端状态逻辑，替换Wails调用 |
| `C-CORE` | 直接复用Codex Core能力，不重写 |
| `H-ADAPTER` | 在HCode Runtime Adapter中实现事件映射 |
| `H-UI` | HCode需要新增或补齐的界面 |
| `MIX` | Reasonix前端加HCode Adapter加Codex Core组合实现 |

## 5. 参考源码总表

| 功能领域 | Reasonix源码 |
|---|---|
| 时间线 | `components/Transcript.tsx` |
| 消息 | `components/Message.tsx` |
| Markdown | `components/Markdown.tsx`、`MarkdownRenderer.tsx` |
| Mermaid | `components/MermaidDiagram.tsx` |
| 数学公式 | `components/latexNormalize.ts`、`mathNormalize.ts`、`mathClassify.ts` |
| 工具卡片 | `components/ToolCard.tsx`、`ToolGroup.tsx` |
| 读取/搜索合并 | `components/ReadOnlyBatch.tsx` |
| 命令进程 | `components/ProcessCard.tsx` |
| Diff | `components/DiffView.tsx`、`InlineDiff.tsx`、`editors/HljsDiff.tsx` |
| 审批 | `components/ApprovalModal.tsx`、`InlineConfirmButton.tsx` |
| Agent提问 | `components/AskCard.tsx` |
| Todo | `components/TodoPanel.tsx` |
| 撤销/回退 | `components/UndoRewindBanner.tsx` |
| 图片 | `components/ImageViewer.tsx`、`lib/markdownImage.ts` |
| 文件引用 | `components/FileReferenceMenu.tsx` |
| 代码查看 | `components/CodeViewer.tsx`、`editors/HljsCode.tsx`、`LineNumberCode.tsx` |
| 对话选区操作 | `components/TranscriptSelectionMenu.tsx` |
| 子Agent | `components/SubagentsPanel.tsx` |
| 上下文 | `components/ContextPanel.tsx`、`ContextWindowRing.tsx` |
| 完整状态机 | `lib/useController.ts` |

## 6. 全量功能迁移矩阵

### AG-01 真实 Agent 主循环

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode接入点 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-01-01 | Chat Completions发送结构化工具定义 | `C-CORE` | Provider工具请求逻辑 | `codex-api`、`core/client` | 部分完成 | DeepSeek返回真实`tool_calls` |
| AG-01-02 | 解析流式工具调用 | `C-CORE` | Provider流式Chunk处理 | `codex-api/sse/chat_completions` | 部分完成 | 工具名、ID、参数增量正确 |
| AG-01-03 | 多轮Agent循环 | `C-CORE` | Reasonix Agent循环行为 | Codex原生Agent loop | 部分完成 | 工具结果回传后模型继续推理 |
| AG-01-04 | 文件读取 | `C-CORE` | Read工具 | Codex工具链 | 进行中 | Agent真实读取工作区文件 |
| AG-01-05 | 文件/文本搜索 | `C-CORE` | Search工具 | Codex工具链 | 进行中 | 返回真实命中而非文本伪命令 |
| AG-01-06 | 目录扫描 | `C-CORE` | Explore流程 | Codex工具链 | 进行中 | 可读取项目顶层和子目录 |
| AG-01-07 | 命令执行 | `C-CORE` | Process执行流程 | `command/exec`、Codex Exec | 进行中 | 命令经Sandbox和Approval执行 |
| AG-01-08 | Apply Patch | `C-CORE` | 文件写入流程 | Codex Patch | 部分完成 | 结构化Patch进入原生Patch链 |
| AG-01-09 | 工具结果回传模型 | `C-CORE` | `tool_result`循环 | Codex Agent loop | 部分完成 | 模型看到执行结果并继续 |
| AG-01-10 | 禁止伪工具文本 | `H-ADAPTER` | 结构化Tool事件 | Provider能力校验 | 未开始 | `<bash>`等仅作为文本显示并提示不支持 |
| AG-01-11 | Provider工具能力声明 | `H-ADAPTER` | Provider能力模型 | HCode Provider Runtime | 部分完成 | UI明确显示Tools/Reasoning/Vision能力 |
| AG-01-12 | Agent最终总结 | `MIX` | Turn完成摘要 | `turn/completed` | 未开始 | 总结含变更、命令、验证和遗留问题 |

### AG-02 Runtime与事件适配

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode接入点 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-02-01 | 客户端自动启动内置app-server | `H-ADAPTER` | Controller生命周期 | Electron supervisor | 部分完成 | 启动后稳定连接自身Runtime |
| AG-02-02 | 初始化和任务列表 | `H-ADAPTER` | Session加载 | `initialize`、`thread/list` | 部分完成 | 不崩溃、不无限连接 |
| AG-02-03 | Item started/updated/completed映射 | `R-STATE` | `useController.ts`事件reducer | `notificationRuntime.ts` | 进行中 | 所有Item只有一个稳定身份 |
| AG-02-04 | 消息delta与快照合并 | `R-STATE` | 流式消息合并 | Runtime reducer | 部分完成 | 不重复、不回退、不丢字 |
| AG-02-05 | Reasoning delta映射 | `R-STATE` | Reasoning事件 | Runtime reducer | 进行中 | 推理流稳定显示和完成 |
| AG-02-06 | Tool dispatch映射 | `R-STATE` | `tool_dispatch`约845行 | Runtime reducer | 未开始 | Tool参数增量按ID合并 |
| AG-02-07 | Tool result映射 | `R-STATE` | `tool_result`约896行 | Runtime reducer | 未开始 | 结果更新原卡片，不新增重复项 |
| AG-02-08 | Approval request映射 | `R-STATE` | `approval_request`约975行 | Runtime reducer | 部分完成 | 请求进入对应Turn并可响应 |
| AG-02-09 | Turn done映射 | `R-STATE` | `turn_done`约1014行 | Runtime reducer | 部分完成 | 清除运行态并刷新任务状态 |
| AG-02-10 | 断线事件补偿 | `R-STATE` | Hydrate/reconcile | `thread/read`、`thread/resume` | 未开始 | 重连后补齐丢失事件 |
| AG-02-11 | Runtime重启恢复 | `MIX` | Controller rebuild | Electron + Runtime | 未开始 | 重启后重新加载当前任务 |
| AG-02-12 | 过期thread处理 | `H-ADAPTER` | Session恢复 | Thread Runtime | 进行中 | 不丢草稿，提示恢复或重建 |

### AG-03 时间线、消息与富内容

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode目标 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-03-01 | Reasonix式连续文档时间线 | `R-UI` | `Transcript.tsx` | `features/layout/Transcript.tsx` | 部分完成 | 消息和过程层级清晰 |
| AG-03-02 | 用户消息 | `R-UI` | `Message.tsx` | Timeline消息组件 | 部分完成 | 乐观消息被正式消息替换 |
| AG-03-03 | Agent消息 | `R-UI` | `Message.tsx` | `AgentMessageItem.tsx` | 部分完成 | 流式与最终快照一致 |
| AG-03-04 | 完整Markdown | `R-UI` | `MarkdownRenderer.tsx` | `RichMessageDocument.tsx` | 进行中 | 标题、表格、引用、列表完整 |
| AG-03-05 | 代码语法高亮 | `R-UI` | `HljsCode.tsx` | RichMessage组件 | 进行中 | ArkTS/Rust/TS/Shell/JSON可用 |
| AG-03-06 | 超长代码折叠与虚拟化 | `MIX` | CodeViewer | RichMessage组件 | 未开始 | 大代码块不阻塞Renderer |
| AG-03-07 | Mermaid | `R-UI` | `MermaidDiagram.tsx` | RichMessage组件 | 未开始 | 安全渲染、错误可降级 |
| AG-03-08 | 数学公式 | `R-UI` | math/latex工具文件 | RichMessage组件 | 未开始 | 行内和块公式正确 |
| AG-03-09 | 图片直接预览 | `R-UI` | `ImageViewer.tsx` | MessageAttachments | 未开始 | 点击放大、缩放、关闭 |
| AG-03-10 | 文件附件预览和定位 | `MIX` | CodeViewer/FileReference | Inspector | 未开始 | 点击打开对应文件 |
| AG-03-11 | 文件具体代码行引用 | `MIX` | FileReferenceMenu | Composer/Inspector | 未开始 | 引用含路径和行范围 |
| AG-03-12 | 消息复制 | `R-UI` | CopyButton/SelectionMenu | AgentMessageItem | 未开始 | 复制原始正文 |
| AG-03-13 | 反馈、重试、继续 | `MIX` | Message操作 | Runtime actions | 未开始 | 每个按钮有真实RPC行为 |
| AG-03-14 | 日期和Turn分隔 | `R-UI` | Transcript | EnhancedTimeline | 未开始 | 历史和实时一致 |
| AG-03-15 | 全文搜索和高亮 | `MIX` | Transcript选择逻辑 | TimelineSearch | 进行中 | 可定位上/下结果 |
| AG-03-16 | 未读标记与回到最新 | `R-STATE` | Transcript滚动 | Transcript | 部分完成 | 阅读历史时不抢滚动 |
| AG-03-17 | 时间线锚点恢复 | `R-STATE` | Hydrate状态 | Thread UI state | 未开始 | 切换任务后恢复位置 |
| AG-03-18 | 大型任务虚拟列表 | `MIX` | Transcript窗口化 | VirtualTimeline | 进行中 | 1000事件仍流畅 |
| AG-03-19 | 复制整轮和导出任务 | `H-UI` | TranscriptSelectionMenu | Task actions | 未开始 | 可导出可读记录 |

### AG-04 工具执行过程

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode目标 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-04-01 | 工具统一卡片 | `R-UI` | `ToolCard.tsx` | `ToolCallItem.tsx` | 部分完成 | 状态、摘要、详情统一 |
| AG-04-02 | 工具分组 | `R-UI` | `ToolGroup.tsx` | Timeline过程组 | 未开始 | 同一执行阶段聚合 |
| AG-04-03 | Read/Search紧凑探索记录 | `R-UI` | `ReadOnlyBatch.tsx` | Timeline过程组 | 未开始 | 多次读取自动合并 |
| AG-04-04 | 同类工具自动合并 | `R-STATE` | useController reducer | Timeline ViewModel | 未开始 | 保留逐项详情和顺序 |
| AG-04-05 | 命令终端式实时输出 | `R-UI` | `ProcessCard.tsx` | ToolCall/Inspector | 部分完成 | 输出增量不重复 |
| AG-04-06 | 命令cwd、耗时、退出码 | `MIX` | ProcessCard | CommandInspector | 部分完成 | 成功和失败信息完整 |
| AG-04-07 | 长日志搜索 | `H-UI` | ProcessCard | CommandInspector | 未开始 | 本地搜索高亮 |
| AG-04-08 | 日志复制、下载和自动滚动 | `MIX` | ProcessCard | CommandInspector | 未开始 | 大日志可操作 |
| AG-04-09 | 工具失败重试 | `MIX` | ToolCard操作 | Runtime action | 未开始 | 重试创建真实调用 |
| AG-04-10 | MCP独立样式 | `R-UI` | InvocationBadge/ToolCard | Timeline | 未开始 | 显示服务器和工具名 |
| AG-04-11 | Skill独立样式 | `R-UI` | InvocationBadge | Timeline | 未开始 | 显示Skill名称和来源 |
| AG-04-12 | 子Agent独立样式 | `R-UI` | `SubagentsPanel.tsx` | Timeline/Inspector | 未开始 | 展示角色、状态和结果 |
| AG-04-13 | 工具跳转文件、Diff、终端 | `MIX` | ToolCard交互 | Inspector | 未开始 | 点击定位真实对象 |

### AG-05 文件修改、Diff与Review

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode接入点 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-05-01 | 创建、修改、删除文件 | `C-CORE` | 文件写入行为 | Codex Patch | 进行中 | Patch真实落盘 |
| AG-05-02 | 重命名和移动文件 | `C-CORE` | Diff状态 | Codex Patch | 未开始 | 事件和Diff正确 |
| AG-05-03 | 多文件变更汇总 | `R-UI` | DiffView | ChangesInspector | 部分完成 | 文件数和增删统计准确 |
| AG-05-04 | 新增/修改/删除/重命名/二进制状态 | `R-UI` | DiffView | UnifiedDiff模型 | 进行中 | 所有状态可区分 |
| AG-05-05 | 单文件/全部文件切换 | `R-UI` | DiffView | ChangesInspector | 部分完成 | 切换不丢Review状态 |
| AG-05-06 | Unified Diff | `R-UI` | InlineDiff/HljsDiff | DiffFileView | 部分完成 | 行号和hunk正确 |
| AG-05-07 | Side-by-side Diff | `H-UI` | DiffView布局参考 | DiffFileView | 未开始 | 左右同步滚动 |
| AG-05-08 | 单hunk接受 | `C-CORE` | 无可直接复用完整后端 | Patch/Review Adapter | 未开始 | 只保留选中hunk |
| AG-05-09 | 单hunk拒绝 | `C-CORE` | 无可直接复用完整后端 | Patch/Review Adapter | 未开始 | 安全恢复被拒绝hunk |
| AG-05-10 | 单文件接受/拒绝 | `MIX` | DiffView交互 | Review Runtime | 未开始 | 文件级Review生效 |
| AG-05-11 | 全部接受/拒绝 | `MIX` | DiffView交互 | Review Runtime | 未开始 | 整轮Review生效 |
| AG-05-12 | 撤销本轮变更 | `R-UI`+`C-CORE` | `UndoRewindBanner.tsx` | Codex rollback/Patch | 未开始 | 不由前端直接覆盖文件 |
| AG-05-13 | 从Diff跳转文件预览 | `R-UI` | DiffView | FilesInspector | 未开始 | 定位对应路径和行 |
| AG-05-14 | Review评论回传Agent | `MIX` | Diff交互 | `turn/steer` | 未开始 | Agent按评论继续修改 |
| AG-05-15 | 修改冲突检测 | `C-CORE` | 恢复逻辑参考 | Patch安全链 | 未开始 | 用户外部修改不会被覆盖 |
| AG-05-16 | Review完成总结 | `H-UI` | Diff摘要 | Turn summary | 未开始 | 显示最终文件、命令和验证 |

### AG-06 审批与Agent提问

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode接入点 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-06-01 | 命令审批 | `R-UI`+`C-CORE` | ApprovalModal | Exec approval | 部分完成 | 决策进入Codex Core |
| AG-06-02 | 文件修改审批 | `R-UI`+`C-CORE` | ApprovalModal | FileChange approval | 部分完成 | Patch等待真实审批 |
| AG-06-03 | 权限/网络审批 | `MIX` | ApprovalModal | Permissions RPC | 未开始 | 显示网络和文件范围 |
| AG-06-04 | 允许一次 | `MIX` | Approval操作 | app-server response | 部分完成 | 仅当前调用生效 |
| AG-06-05 | 本任务允许 | `MIX` | Approval模式 | approval policy | 未开始 | 当前任务内生效 |
| AG-06-06 | 始终允许 | `MIX` | Approval模式 | approval policy | 未开始 | 明确持久化范围 |
| AG-06-07 | 拒绝并输入原因 | `R-UI` | ApprovalModal | approval response | 未开始 | 原因返回Agent |
| AG-06-08 | 审批详情 | `R-UI` | ApprovalModal | Timeline | 未开始 | 显示命令、cwd、网络、文件 |
| AG-06-09 | 多问题Agent提问 | `R-UI` | `AskCard.tsx` | Tool user input | 未开始 | 支持多题 |
| AG-06-10 | 单选、多选、文本回答 | `R-UI` | AskCard | Tool input response | 未开始 | 回答结构正确 |
| AG-06-11 | 返回上一步 | `R-STATE` | AskCard状态 | Local UI state | 未开始 | 已答内容保留 |
| AG-06-12 | 倒计时和自动处理 | `R-STATE` | Ask状态 | Runtime policy | 未开始 | 超时行为明确 |
| AG-06-13 | MCP elicitation | `H-ADAPTER` | Ask交互参考 | MCP elicitation RPC | 未开始 | 表单请求可响应 |
| AG-06-14 | 动态工具用户输入 | `H-ADAPTER` | Ask交互参考 | DynamicToolCall | 未开始 | 输入结果返回工具 |

### AG-07 任务控制与恢复

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode接入点 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-07-01 | 发送新Turn | `C-CORE` | sendToTab | `turn/start` | 部分完成 | 真实任务启动 |
| AG-07-02 | 运行中追加要求 | `R-STATE` | Steer逻辑 | `turn/steer` | 部分完成 | 不创建新任务 |
| AG-07-03 | 停止任务 | `R-STATE` | Cancel逻辑 | `turn/interrupt` | 部分完成 | 状态最终一致 |
| AG-07-04 | 暂停和继续 | `MIX` | Session控制 | Core能力适配 | 未开始 | 可恢复原执行上下文 |
| AG-07-05 | 重试上一轮 | `MIX` | Send recovery | Thread/Turn Runtime | 未开始 | 从原输入重新运行 |
| AG-07-06 | 从失败Turn继续 | `MIX` | Recovery逻辑 | Runtime action | 未开始 | 保留已完成工具结果 |
| AG-07-07 | 分叉任务 | `C-CORE` | Session fork行为 | `thread/fork` | 未开始 | 新任务拥有独立历史 |
| AG-07-08 | 上下文压缩 | `C-CORE` | ClearContextCard | `thread/compact/start` | 未开始 | 展示压缩状态和结果 |
| AG-07-09 | 排队消息 | `R-STATE` | Controller queue | Composer/Runtime | 未开始 | 顺序执行且可取消 |
| AG-07-10 | 排队消息编辑和排序 | `R-UI` | Queue交互 | Composer | 未开始 | 编辑不丢附件 |
| AG-07-11 | 长任务后台运行 | `MIX` | Jobs状态 | Electron/Runtime | 未开始 | 关闭窗口后策略明确 |
| AG-07-12 | 完成和审批通知 | `H-UI` | Notice/Jobs | Electron notification | 未开始 | 点击返回对应任务 |
| AG-07-13 | 重启后恢复任务 | `R-STATE` | Hydrate/resume | `thread/resume` | 部分完成 | 内容与运行态一致 |
| AG-07-14 | 恢复草稿、附件和面板状态 | `R-STATE` | Tab状态 | Desktop storage | 未开始 | 按任务恢复 |

### AG-08 Composer增强

保留 HCode Composer；只迁移缺失逻辑。

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode目标 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-08-01 | 自适应高度 | `R-STATE` | RichComposerInput | HCode Composer | 部分完成 | 高度随内容增长 |
| AG-08-02 | 图片粘贴 | `R-STATE` | Composer附件逻辑 | Composer | 未开始 | 生成图片附件 |
| AG-08-03 | 剪贴板文件粘贴 | `R-STATE` | Composer附件逻辑 | Composer | 未开始 | 文件保持真实路径/内容 |
| AG-08-04 | 拖拽附件 | `R-STATE` | Composer | Composer | 部分完成 | 文件类型正确 |
| AG-08-05 | 文件搜索选择器 | `R-UI` | FileReferenceMenu | ComposerResourceHub | 进行中 | 可搜索并插入引用 |
| AG-08-06 | Skill选择器 | `MIX` | ArgMenu/SlashMenu | ComposerSkills | 进行中 | 使用真实Skills列表 |
| AG-08-07 | MCP选择器 | `MIX` | ArgMenu | ComposerResourceHub | 未开始 | 使用真实MCP列表 |
| AG-08-08 | Mention Chip | `R-UI` | RichComposerInput | Composer | 未开始 | 引用不只是纯文本 |
| AG-08-09 | 按任务保存草稿 | `R-STATE` | Tab draft | Composer store | 未开始 | 切换任务不丢草稿 |
| AG-08-10 | 历史输入上下翻阅 | `R-STATE` | Composer历史 | Composer | 未开始 | 上下键可恢复历史 |
| AG-08-11 | 快捷命令执行 | `R-UI` | SlashMenu | Composer | 进行中 | 每条命令有真实行为 |
| AG-08-12 | Token预估和上下文占用 | `MIX` | ContextWindowRing | Composer | 部分完成 | 使用真实Token数据 |
| AG-08-13 | 真实语音输入 | `H-UI` | 无直接后端 | Electron/Composer | 未开始 | 转写后由用户确认发送 |

### AG-09 计划、Todo与进度

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode目标 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-09-01 | Todo面板 | `R-UI` | `TodoPanel.tsx` | Timeline/Inspector | 未开始 | 与真实计划事件同步 |
| AG-09-02 | Todo历史版本 | `R-STATE` | Controller状态 | Runtime model | 未开始 | 可查看变更历史 |
| AG-09-03 | 计划变更提示 | `R-UI` | Todo更新 | Timeline | 未开始 | 明确新增/删除/修改 |
| AG-09-04 | 点击步骤定位执行 | `MIX` | Todo交互 | Timeline anchors | 未开始 | 定位工具和输出 |
| AG-09-05 | 失败步骤重试 | `MIX` | Retry逻辑 | Runtime action | 未开始 | 创建真实后续Turn |
| AG-09-06 | 用户勾选和调整计划 | `H-UI` | Todo交互参考 | Plan Runtime | 未开始 | 修改返回Agent |
| AG-09-07 | 计划完成总结 | `MIX` | Turn summary | Timeline | 未开始 | 结果可追溯 |

### AG-10 错误、性能和可访问性

| ID | 功能 | 迁移类型 | Reasonix参考 | HCode目标 | 状态 | 完成标准 |
|---|---|---|---|---|---|---|
| AG-10-01 | Provider认证失效界面 | `H-UI` | ErrorBoundary/Notice | Timeline/Settings | 未开始 | 引导重新保存Key |
| AG-10-02 | 限流界面 | `H-UI` | Notice | Timeline | 未开始 | 显示重试时间 |
| AG-10-03 | 上下文超限界面 | `MIX` | ClearContextCard | Timeline | 未开始 | 可发起压缩 |
| AG-10-04 | 工具失败界面 | `R-UI` | ToolCard | Timeline | 部分完成 | 显示原因和重试 |
| AG-10-05 | Runtime错误界面 | `R-UI` | RemoteConnectionErrorDialog | AppShell | 进行中 | 显示真实崩溃原因 |
| AG-10-06 | 崩溃后草稿和附件恢复 | `R-STATE` | Hydrate | Desktop storage | 未开始 | 重启后恢复 |
| AG-10-07 | Renderer错误边界 | `R-UI` | ErrorBoundary | AppShell/Timeline | 未开始 | 单卡片错误不白屏 |
| AG-10-08 | 1000事件性能 | `MIX` | Transcript | VirtualTimeline | 进行中 | 滚动和流式不卡顿 |
| AG-10-09 | 深色/浅色主题 | `R-UI` | Theme组件参考 | HCode Token | 部分完成 | 所有组件适配 |
| AG-10-10 | 响应式布局 | `R-UI` | Workspace布局 | AppShell | 部分完成 | 窄窗口可用 |
| AG-10-11 | 高DPI | `H-UI` | CSS参考 | Global styles | 未开始 | 125/150/200%正常 |
| AG-10-12 | 键盘与ARIA | `R-UI` | Reasonix交互 | 全部组件 | 未开始 | 关键操作可键盘完成 |
| AG-10-13 | 减少动画 | `R-UI` | Theme/动画 | Global styles | 未开始 | 遵循系统设置 |

## 7. HCode代码落点

| 领域 | HCode目标目录 |
|---|---|
| Runtime事件转换 | `apps/hcode-desktop/src/app-server/runtime/` |
| Thread/Turn控制 | `apps/hcode-desktop/src/app-server/useWorkspaceThreadRuntime.ts` |
| 主时间线 | `apps/hcode-desktop/src/features/layout/Transcript.tsx` |
| 时间线组件 | `apps/hcode-desktop/src/features/timeline/` |
| Composer增强 | `apps/hcode-desktop/src/features/composer/` |
| Diff与文件 | `apps/hcode-desktop/src/features/inspector/` |
| Approval/Review | `apps/hcode-desktop/src/features/timeline/ApprovalItem.tsx`、`workspacePages/ApprovalsDiffPage.tsx` |
| Electron Runtime | `apps/hcode-desktop/electron/` |
| Chat Completions工具适配 | `codex-rs/codex-api/`、`codex-rs/core/` |

## 8. 实施里程碑

### M1：真实Agent工具主链路

范围：AG-01、AG-02核心项。  
当前状态：进行中。

出口条件：

1. 使用真实Provider发送“读取当前项目并列出前三个顶层条目”。
2. 模型产生结构化工具调用。
3. Codex执行真实读取或命令。
4. 工具结果返回模型。
5. Agent继续并输出基于真实结果的回复。
6. 不出现伪`<bash>`工具文本。

### M2：Reasonix工具时间线

范围：AG-03、AG-04。

出口条件：

1. 迁移Message、Markdown、ToolCard、ReadOnlyBatch、ProcessCard。
2. app-server事件映射到统一ViewModel。
3. 文件读取、搜索、命令自动分组。
4. 流式消息、推理和工具无重复。

### M3：Patch、Diff、Approval、Review

范围：AG-05、AG-06审批部分。

出口条件：

1. Agent提出真实Patch。
2. 用户审批后Codex写入文件。
3. 多文件Diff进入Review。
4. 用户拒绝或评论后Agent继续修改。
5. 最终接受后Agent执行构建。

### M4：任务控制和恢复

范围：AG-07。

出口条件：

1. Stop、Steer、Retry、Fork和Compact真实可用。
2. WebSocket断线后事件补偿。
3. Runtime重启后恢复当前任务。
4. 草稿、附件和滚动位置恢复。

### M5：Agent提问、Composer和计划

范围：AG-06提问、AG-08、AG-09。

出口条件：

1. 多问题和MCP elicitation可响应。
2. Composer文件、Skill、MCP和Mention完整。
3. Todo和计划与真实执行同步。

### M6：富内容、性能和桌面质量

范围：AG-03富内容、AG-10。

出口条件：

1. 图片、Mermaid、公式和大代码块可用。
2. 1000事件任务保持流畅。
3. 响应式、主题、高DPI、键盘和错误恢复通过。

## 9. 当前执行顺序

只允许按以下顺序推进：

1. 修复真实Provider工具调用。
2. 跑通项目读取和命令执行。
3. 接入Reasonix Controller事件合并逻辑。
4. 迁移Reasonix工具时间线组件。
5. 跑通Patch、审批、Diff和Review。
6. 完成Stop、Steer、Retry、恢复和分叉。
7. 迁移Agent提问、Todo和缺失Composer能力。
8. 完成富内容、性能和桌面质量。

在M3完成以前，不新增与对话工作区无关的页面。

## 10. 进度更新规则

- 只有完整里程碑达到出口条件，才更新总体进度。
- 迁移一个组件但未接真实Runtime，状态仍为“进行中”。
- 页面可见但按钮无真实行为，状态不得超过“部分完成”。
- `完成`必须具备真实Provider、真实项目和真实工具结果证据。
- 每完成一个里程碑，在本文件记录日期、实现文件、运行结果和已知限制。

## 11. 里程碑记录

| 里程碑 | 状态 | 完成日期 | 证据 | 已知限制 |
|---|---|---|---|---|
| M1 真实Agent工具主链路 | 进行中 | — | 已完成工具定义、流式`tool_calls`、显式工具历史、并行调用合并、`apply_patch`映射；`codex-core`编译通过 | 尚需有效Provider完成真实读取/Exec/Patch验收 |
| M2 Reasonix工具时间线 | 未开始 | — | — | 依赖M1真实事件 |
| M3 Patch/Diff/Approval/Review | 未开始 | — | — | 依赖M1、M2 |
| M4 任务控制和恢复 | 未开始 | — | — | 依赖稳定事件模型 |
| M5 提问/Composer/计划 | 未开始 | — | — | 依赖M2 |
| M6 富内容/性能/质量 | 未开始 | — | — | 最终收口 |
