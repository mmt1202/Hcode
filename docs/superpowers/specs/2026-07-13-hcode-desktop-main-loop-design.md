# HCode Desktop 主任务闭环设计规格

## 1. 目标

本规格定义 HCode Desktop 第一优先级施工范围：把现有客户端收敛为接近 Codex 成熟度的桌面 Agent 主任务闭环。

产品最终目标保持不变：完整 Codex 桌面产品能力、HarmonyOS 全生命周期专家能力和跨端迁移引擎。主任务闭环不是缩水版本，而是后续设置中心、Harmony 工作流和迁移引擎统一接入的产品骨架。

## 2. 已确认方向

采用“Codex 主闭环”信息架构：

- 左侧组织全局入口、项目文件夹和项目下的会话。
- 中央始终以 Agent 会话、执行时间线和 Composer 为主焦点。
- 右侧 Inspector 默认收起，按需展示文件、变更、环境和 HCode 结果。
- Harmony 项目分析、构建、诊断、文档和迁移通过 Composer、命令入口、工具调用和 Inspector 接入。
- 深度功能页继续存在，但不作为主界面常驻一级导航。
- 不采用多面板仪表盘作为默认工作区。

## 3. 非目标

本阶段不做以下事情：

- 不重写 Codex Agent Core、app-server、patch、approval、exec、sandbox 或 model-provider。
- 不引入第二套会话状态、执行内核或假数据源。
- 不删除设置中心、Harmony 深度页面或迁移页面。
- 不把所有 HCode 能力同时展示在主界面。
- 不使用 seeded thread、mock transport、假 usage 或假工具状态。
- 不把 Vite 浏览器页面定义为桌面产品交付。

## 4. 主界面信息架构

### 4.1 桌面标题栏

Windows 使用自绘标题栏，macOS 使用系统原生窗口控件。

标题栏包含：

- 导航折叠、后退和前进。
- 文件、编辑、视图和帮助菜单。
- 可拖拽区域。
- Windows 最小化、最大化和关闭按钮。

标题栏不展示模型、renderer 模式、runtime 路径或调试状态。关闭按钮在 Windows 默认隐藏到托盘，菜单和托盘提供真正退出入口。

### 4.2 项目与会话侧边栏

侧边栏只使用用户产品语言，不暴露 thread、item、provider source 等内部术语。

固定入口：

- 新建任务。
- 已安排。
- 插件与能力。
- 审批与更改。

项目区按 `cwd` 分组：

- 一个工作目录对应一个项目文件夹。
- 项目下展示已经物化并拥有名称或预览的会话。
- 空会话不进入项目树。
- 会话只展示名称；运行、审批和错误通过轻量状态点表达。
- 项目可以折叠、固定、打开和切换。
- 搜索同时过滤项目和会话。

归档会话通过项目区标题操作进入，不与当前会话混排。

### 4.3 新任务状态

用户点击新建任务后：

- 中央显示“我们该构建什么？”欢迎状态。
- 显示探索代码、构建功能、审查代码和修复问题四个快捷建议。
- 显示当前项目、执行环境和分支上下文。
- 不显示“未命名会话”。
- 不显示任务标题栏。
- 不向会话列表写入未物化会话。

发送第一条消息后才建立可见会话，并根据 app-server 返回的名称或预览显示在项目下。

### 4.4 任务标题栏

已物化会话显示单行标题栏：

- 项目图标和会话名称。
- “更多”菜单：重命名、归档、复制、Fork/侧边任务和删除。
- 搜索、变更和 Inspector 开关。
- 环境/模式入口。

路径、模型、线程 ID、运行时和目标预算不在标题栏常驻展示。

### 4.5 中央执行时间线

时间线按照 app-server 事件顺序展示：

- 用户消息。
- Agent 消息和流式增量。
- reasoning 摘要。
- plan 与计划更新。
- 命令执行和输出。
- MCP、Plugin、App、Skill 和动态工具调用。
- 文件修改、Patch 和 Diff 摘要。
- approval、permission 和 elicitation 请求。
- 错误、重试、限流和 provider reroute。
- turn 完成状态和 usage 摘要。

同一 app-server item 必须稳定映射为一个视觉节点。实时 item 与 `turn/completed` 最终快照使用“当前轮次替换”策略，不允许重复追加 Agent 回复。

工具卡默认显示名称、状态和一行摘要；输出和参数按需展开。文件修改显示文件数、增删行和 Diff 入口。审批卡必须在时间线内可直接处理。

### 4.6 Composer

Composer 固定在中央区域底部并随文本自动增高，最大高度受窗口限制。

支持：

- 多行输入、Enter 发送、Shift+Enter 换行。
- 图片、代码和普通文件附件卡片。
- `/` 命令。
- `@` 文件、文档、MCP、Plugin、App 和工作区引用。
- `$skill` 结构化引用。
- 模型和 Provider 选择。
- reasoning effort。
- approval 模式。
- 语音入口和发送状态。
- Harmony 快捷动作：项目分析、构建诊断、日志分析、文档搜索和迁移规划。

候选面板按光标位置解析触发符。选择项必须回写正确位置，附件和结构化 mention 不依赖纯文本占位。

模型、推理强度和审批模式写入真实配置或 turn 请求，不允许只改变本地标签。

### 4.7 Inspector

Inspector 默认收起，并通过任务标题栏打开。

页签：

- 文件：项目文件浏览、引用和当前打开文件。
- 更改：未提交变更、Patch、Diff、Review 和 Approval。
- 环境：cwd、分支、工作树、本地/远程环境和执行状态。
- HCode：Harmony 项目分析、ArkTS 诊断、工具链、设备、日志、文档和迁移结果。

Inspector 只展示当前会话或当前项目上下文，不重复设置中心内容。窄窗口使用覆盖式抽屉，不挤压主阅读区。

### 4.8 状态栏

默认只显示：

- app-server 连接状态。
- 当前模型/Provider。
- 当前分支或工作区。
- Context left。
- 待审批数量。
- Harmony 工具链异常状态。

费用、缓存、Bot、运行时路径和详细 token 进入可配置状态面板，不全部固定展示。

## 5. 组件边界

主闭环按职责拆分：

- `DesktopTitleBar`：窗口菜单、导航和窗口 IPC。
- `ProjectSidebar`：全局入口、项目树、会话树和归档入口。
- `TaskSurface`：新任务或已物化会话的状态切换。
- `TaskHeader`：当前会话操作和 Inspector 入口。
- `Timeline`：事件排序、虚拟化和节点渲染。
- `TimelineItem` 子组件：消息、命令、工具、Diff、审批和错误。
- `Composer`：输入、附件、mention、模型和权限。
- `Inspector`：文件、更改、环境和 HCode 页签。
- `StatusBar`：最小状态集合和详情弹层。

`AppShell` 只负责编排这些区域，不承载具体业务表单。

现有大文件需要逐步拆分：

- `styles.css` 按 tokens、shell、timeline、composer、inspector、settings 和 workflow 分层。
- `useAppServerRuntime.ts` 按 connection、thread、turn、capabilities、filesystem 和 HCode API 拆分内部 hooks/reducers；保持一个对外 controller。
- `SettingsPage.tsx` 在后续设置中心阶段按设置域拆分。

## 6. 数据流

### 6.1 新任务

1. 用户选择项目或使用当前项目。
2. 客户端进入本地 draft 状态，不立即把空会话加入项目树。
3. 用户发送第一条消息。
4. 客户端调用 `thread/start`，再调用 `turn/start`。
5. `thread/started`、`thread/name/updated` 和 item/turn 通知更新真实会话。
6. 会话物化后加入对应项目文件夹。

### 6.2 执行事件

1. `item/started` 创建或更新时间线节点。
2. delta 通知更新同一节点。
3. `item/completed` 写入该节点最终状态。
4. `turn/completed` 用最终 turn 快照替换本轮区间，不追加重复节点。
5. token usage、status 和 name 通知独立更新会话元数据。

### 6.3 Harmony 工具

1. Composer 快捷动作或 Agent 触发 HCode 能力。
2. 分析类调用 `hcodeProject/*`、`hcodeDiagnostics/*`、`hcodeDocs/*` 或 `hcodeMigration/*`。
3. 执行类先调用 `hcodeTools/buildCommand` 生成命令。
4. 客户端通过 Codex `command/exec` 执行，保留 sandbox 和 approval。
5. 结果进入时间线，并同步到 HCode Inspector。

## 7. 状态与错误处理

必须覆盖：

- app-server 启动中、已连接、断线和重连。
- runtime 不存在、端口占用和外部 app-server 已运行。
- 未选择项目。
- 空项目、空会话和未物化会话。
- provider 未配置或密钥引用不可用。
- turn 执行失败、限流和取消。
- 工具不存在、设备未连接和构建失败。
- approval 待处理和已失效。
- 文件读取、Diff 和迁移目标路径失败。

错误信息使用用户语言，并提供下一步动作。线程 ID、RPC 方法和原始堆栈放入可复制的详情区，不作为主错误文案。

## 8. 响应式与动效

- `>= 1280px`：项目侧栏、中央区和可选 Inspector。
- `960px–1279px`：Inspector 使用覆盖式抽屉。
- `< 960px`：项目侧栏可折叠，中央区占满。
- Composer 始终与中央区对齐，不跨越侧栏或 Inspector。
- 菜单、弹窗、侧栏和 Inspector 使用 120–200ms 动效。
- 支持 `prefers-reduced-motion`。
- 所有菜单可通过键盘关闭和导航，焦点状态可见。

## 9. 实施顺序

1. 清理主导航和 AppShell 编排。
2. 完成项目/会话树和空任务状态。
3. 重构时间线 item 映射与重复事件合并。
4. 完成 Composer 结构化输入和真实设置写入。
5. 重构 Inspector 与 Diff/Approval 闭环。
6. 收敛状态栏、响应式和动效。
7. 拆分样式与 runtime 大文件。
8. 完成桌面运行和关键路径验证。

## 10. 验收标准

### 10.1 产品体验

- 用户可以从项目创建任务、发送消息、查看执行、审批修改并继续验证。
- 新任务不显示“未命名会话”或内部错误。
- 一个服务端回复只显示一次。
- 主界面没有常驻技术调试数据和多面板噪音。
- 项目、会话、工具、Diff、审批和 Composer 的交互接近 Codex 客户端。
- Harmony 能力可以从同一主闭环触发和查看。

### 10.2 数据真实性

- 产品运行入口只连接真实 app-server。
- 所有会话、模型、Skills、工具、Diff、approval 和 usage 来自真实 API 或事件。
- 未返回数据明确显示不可用，不构造假值。
- Harmony 命令执行复用 Codex `command/exec`。

### 10.3 工程质量

- Electron renderer 生产构建成功。
- 关键 reducer、事件合并、项目分组和 Composer trigger 有针对性测试。
- Windows 标题栏、托盘和 IPC 正常；macOS 不显示 Windows 控件。
- 关键状态通过桌面窗口截图或自动化验证。
- 不修改或绕过 Codex sandbox、execpolicy 和 approval 安全边界。

## 11. 后续阶段接口

主闭环完成后：

1. 设置中心按照相同设计语言重构，并接入全部真实配置读写。
2. Harmony 工作流补齐设备、hilog、构建诊断和修复验证闭环。
3. 迁移引擎补齐源项目分析、计划、骨架、文件审批、构建和验收。
4. 最后推进团队、远程任务、Bot gateway 和企业能力。
