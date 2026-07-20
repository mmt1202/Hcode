# HCode Desktop / Studio 完整产品规格

## 定位

HCode Desktop / Studio 是基于 Codex app-server 和 Codex Agent Core 的 HarmonyOS / OpenHarmony 垂直 AI 开发工作台。

客户端工程保持 `codex-rs/apps/hcode-desktop` 为正式主体，直接从 `Agentcode/` 迁移成熟前端功能并连接现有 HCode Runtime。产品目标不是做一个聊天壳，也不是照着参考项目重新实现一套成熟 UI。

HCode 的完整客户端保留 AionUi 成熟的 Electron 壳、工作区、文件预览、Diff、设置、MCP、Bot、定时任务和多平台能力；移除 AionCore、自有 Provider 执行链和重复状态源；继承 Codex 的任务流、approval、Patch、Exec、Sandbox 和工具调用语义；把 Reasonix 中有价值的交互吸收为局部能力。

现有客户端、app-server 通信、协议类型、Provider 配置和 HarmonyOS 专属功能全部保留；新增能力通过直接复制成熟客户端模块并替换 Runtime 依赖实现。完整边界见 `docs/需求文档/33-HCode客户端成熟功能直接迁移架构决策.md`。

HCode Desktop 的产品形态必须是真正的桌面客户端。React/Vite 只能作为桌面客户端 renderer 的工程实现方式；`localhost`、Vite dev server、浏览器预览页都不能被定义为产品交付。开发调试可以临时使用 renderer dev server，但用户实际安装和启动的 HCode Desktop 必须通过桌面壳加载 renderer，并连接真实 app-server / CodexCLI 能力。

HCode Desktop 运行期不得使用 seeded thread、mock transport 或假 usage/cost 数据伪装真实功能。测试代码可以使用受控 fake transport 验证 reducer 或协议映射，但产品运行入口必须只消费真实 app-server 返回的数据。未返回的数据在 UI 中只能呈现为未返回、未配置或不可用状态，不能被伪造成真实连接、真实费用或真实运行结果。

本文档定义完整目标形态。工程实现可以按依赖顺序推进，但每个实现步骤都必须朝本文档定义的完整产品收敛，不能把中间状态定义成缩水版产品。

## 客户端框架与设计基准

### 工程主体：现有 HCode Desktop

- 正式客户端目录为 `codex-rs/apps/hcode-desktop`。
- AionUi 是主要成熟组件来源，其他 Agentcode 项目按功能补充。
- 成熟 UI 组件优先直接复制并替换数据源，不在现有客户端中照着重新实现。
- 用户可见品牌、导航、首页、设置和任务页面替换为 HCode。
- 所有 Agent 数据和动作必须通过 HCode Adapter 接入真实 app-server。

### 交互主基准：Codex Desktop

HCode 的主界面和主交互以 Codex 客户端为基准：

- 左侧轻量导航栏，包含新对话、搜索、已安排任务、插件、项目、对话和设置入口。
- 中间为干净的任务/对话阅读区，内容居中，保持 Codex 的留白、阅读密度和工程工具气质。
- 输入区采用底部浮动 composer，支持模型、模式、审批策略、附件、命令和发送操作。
- 右上角保留环境信息、变更、分支、本地状态、来源等 Codex 风格的环境卡片。
- 工具调用、diff、approval、权限请求、文件修改和命令执行遵循 Codex app-server 事件流。
- 设置页采用 Codex 风格的全页设置中心：左侧分类导航，右侧低密度表单，不使用重卡片工作台布局。

### 补充参考：Reasonix

Reasonix 只作为功能和局部交互参考：

- 上下文统计面板。
- 底部 token 命中率、费用、余额、当前模型状态栏。
- 更完整的模型/provider 设置体验。
- Bot 连接设置入口。
- MCP、Skills、Plugins、Memory 的集中管理方式（但plugins和Skills还和codex的保持一致交互和UI）。
- 命令面板、任务模板、会话管理和状态栏信息组织。

HCode 不采用 Reasonix 的整体视觉风格、紫色主色、顶部多标签主导航、大面积重卡片布局或 Go kernel 架构。

## 非目标和边界

HCode Desktop 不做以下事情：

- 不把 Web/Vite/localhost 预览页作为产品交付形态。
- 不替换 Codex Agent Core。
- 不引入第二套 patch、approval、exec、sandbox 或 model-provider 内核。
- 不在产品运行期使用 mock transport、seed thread 或伪造 token/费用/连接状态。
- 不复制 Reasonix 源码作为 HCode 主线实现。
- 不把用户引导到 Codex/OpenAI 登录作为 HCode 的默认路径。
- 不在客户端保存明文 API key。
- 不绕过 Codex app-server 的 approval、权限和 sandbox 机制。
- 不使用 HarmonyOS 或华为官方商标作为 HCode 品牌资产。
- 不继续扩建旧 `apps/hcode-desktop` 作为最终产品。
- 不把 AionCore、AionUi 自有 Provider Runtime 或 conversation 数据库作为 HCode 任务事实源。

## 主界面信息架构

### 左侧导航

左侧导航按 Codex 客户端组织，保持轻量、稳定、可扫描：

- 新任务：在选定项目中创建新的 HCode 任务。
- 搜索：搜索项目、任务、文件、docs 和设置项。
- 已安排：展示计划任务、自动化任务、定时检查和远程任务。
- 插件：进入 MCP / Skills / Plugins / Apps 的能力中心。
- 项目：列出最近项目、固定项目、Harmony 项目、迁移源项目。
- 任务：列出最近任务和归档任务。
- 设置：进入完整设置中心。

项目列表应展示项目名、最近活动时间、状态、是否运行中、是否有未处理 approval、是否是 Harmony 项目。Reasonix 的项目树只作为“项目/会话组织能力”参考，视觉和密度应回到 Codex 风格。

### 中央任务区

中央任务区是产品主焦点，必须优先服务 coding agent 工作流：

- 用户消息。
- Agent 回复。
- reasoning 摘要和折叠内容。
- 工具调用卡片。
- 命令执行状态和输出。
- 文件修改、patch、diff。
- approval / permission request。
- 错误、重试、模型 reroute、rate limit、provider 错误。
- turn completed 和 usage 摘要。

任务区不应被 Harmony 面板或设置型信息挤占。HCode 垂直能力应通过右侧 inspector、环境卡片、命令入口或任务模板进入。

### Composer

Composer 保持 Codex-like 浮动输入框：

- 多行输入。
- 发送按钮。
- 模型/供应商选择。
- reasoning effort / 模式选择。
- approval 模式选择。
- 附件/图片/文件引用。
- `/` 命令。
- `@` 文件、插件、app、docs、skill 引用。
- `$skill` 和 plugin/app mention 的结构化输入项。
- Harmony 快捷动作：项目分析、构建诊断、docs 搜索、迁移规划。

HCode 的输入触发逻辑是自有交互规范，不作为 Reasonix bug 修复任务描述。无论输入框当前是否已有文本，只要光标位置出现有效触发符，相关候选面板都应按光标上下文弹出，并能把选择项插回正确位置。

### 右侧环境和 Inspector

右侧区域默认保持 Codex 的环境信息卡片，按需展开为 inspector：

- 环境信息：本地/远程、cwd、git branch、变更数量、CI 状态、来源。
- 变更：工作区文件变更、diff 摘要、未提交状态。
- 文件：当前项目文件浏览和引用。
- 改动：patch、approval、review 结果。
- HCode：项目分析、ArkTS 诊断、docs 搜索、迁移报告、工具链状态。

Reasonix 的右侧上下文统计不应常驻挤占主工作区。它应作为 inspector 的一个可切换页，或从状态栏弹出的统计面板。

### 底部状态栏

HCode 需要吸收 Reasonix 的底部信息密度，但视觉应符合 Codex：

- 当前 provider / model。
- 当前 approval 模式。
- 当前 workspace / branch。
- 本次 token、会话 token、context left。
- 缓存命中率、平均命中率。
- 本次费用、会话费用、余额。
- app-server 连接状态。
- 后台任务数量。
- Bot 运行状态。
- Harmony 工具链状态。

状态栏必须可配置显示项，避免把所有指标同时固定显示造成噪音。

## 上下文和费用统计

HCode 应提供比 Codex 默认客户端更完整的上下文统计：

- Context left：剩余上下文百分比和 token 数。
- Window：模型上下文窗口。
- Used：已用 token。
- 压缩阈值。
- 会话请求数。
- 运行时间。
- prompt / completion / reasoning token。
- cache hit / cache miss token。
- 命中率和平均命中率。
- 按来源拆分：executor、planner、subagent、compaction、classifier、title、docs、Harmony diagnostics。
- 成本：本次费用、会话费用、余额。
- 读过的文件和改过的文件。

这些指标优先从 app-server 的 token usage、thread events 和 context 相关 API 获取。未返回的指标显示为未返回或 `--`，不能在 UI 中伪造为真实数据。

## 完整设置中心

设置中心是 HCode 客户端的核心产品面，不是附属页面。HCode 应以 Codex 设置页视觉为基准，吸收 Reasonix 设置覆盖面。

### 设置导航结构

推荐分组：

- 个人：常规、外观、配置、个性化、宠物、键盘快捷键。
- 集成：MCP 服务器、浏览器、电脑操控、插件、Bot 连接。
- 编码：模型与供应商、密钥与安全、权限与审批、Git、环境、工作树、Hooks。
- HCode：Harmony 工具链、OpenHarmony 文档、Skills、知识与记忆、迁移复刻、AppGallery。
- 归档：已归档对话、数据导入导出、日志和诊断。
- 关于：更新、许可证、版本、遥测。

### 常规

常规页覆盖：

- 工作模式：编程模式、日常工作模式、计划模式、目标模式。
- 默认权限：读取、workspace-write、full access、按需审批。
- 自动审核：是否启用 auto review / approvals reviewer。
- 默认 Shell：PowerShell、pwsh、cmd、bash、zsh、系统默认。
- 智能体环境：Windows 原生、WSL、远程环境。
- UI 语言：中文、英文、跟随系统。
- 底部面板显示。
- 默认终端位置。
- 代码审查视图：行内视图、分离视图。
- 导入其他 AI 应用工作内容。
- 许可证和第三方声明。

### 外观

外观页覆盖：

- 主题：自动、浅色、深色。
- 主题风格：Codex-like 默认、紧凑、工作台增强。
- 字体和等宽字体。
- 字号。
- UI 缩放。
- 布局密度。
- 状态栏样式：图标、文字、混合。
- 状态栏显示项排序。
- HCode 机器人显示位置：空状态、引导、关闭。

HCode 不能模仿 Codex、Reasonix、Cursor、Trae 的商标。机器人形象可用于空状态和引导，不应干扰主任务区。

### 模型与供应商

模型与供应商是 HCode 的核心差异项，必须完整规划。

能力范围：

- 默认执行模型。
- 规划模型。
- 子代理模型。
- 子代理 reasoning effort。
- 子代理最大深度。
- 任务策略：源码分析、ArkTS 修复、文档整理、迁移复刻、日志诊断、UI 设计。
- provider 列表：OpenAI-compatible、DeepSeek、Qwen、本地模型、企业网关。
- provider preset：预设供应商模板。
- base URL。
- chat URL / models URL。
- default model。
- 可选 vision model。
- reasoning protocol。
- extra headers / extra body。
- balance URL。
- provider 可用性和 key 状态。
- 一键测试 provider。
- 获取模型列表。

HCode 模型配置必须使用 `hcodeProvider/*` 和 `modelProvider: "hcode:<providerId>"`，默认不走 Codex/OpenAI 登录。Codex 的 `model/list`、`modelProvider/capabilities/read` 可作为展示和能力检测补充，但不能把用户强制带到 Codex account login。

### 密钥与安全

密钥页覆盖：

- env key 名称。
- secret ref。
- key 是否已配置。
- key 来源路径。
- 设置 key。
- 清除 key。
- 检查配置污染。
- 禁止 `api_key`、`bearer_token`、`experimental_bearer_token` 明文入库。
- 企业 secret 管理策略。
- provider TOML 只存引用，不存明文。

已有 HCode provider 持久化 API 已能读写 `CODEX_HOME/hcode/providers.toml` 并拒绝明文 secret；`secret_ref` 通过 HCode 本机加密 secrets 在运行时解析为模型请求凭据。

### 记忆与知识

HCode 必须产品化 Codex memories 和 HCode knowledge，而不是让用户猜它在哪里。

能力范围：

- 用户记忆。
- 项目记忆。
- 本地工作区记忆。
- 归档记忆。
- 记忆建议。
- Skill 建议。
- 记忆引用在消息中的可见性。
- 开启/关闭 memory compiler。
- 清理记忆。
- 导入/导出记忆。
- HCode knowledge 根目录。
- OpenHarmony docs index 状态。
- docs 源仓库、commit、文档数量。
- 搜索 OpenHarmony docs。

Codex app-server 已有 `memory/reset`、thread memory mode、memories 相关内部能力。HCode 客户端通过现有 app-server 能力展示和管理记忆状态，精细读写能力进入 HCode app-server 正式能力规划。

### MCP 服务器

MCP 设置页覆盖：

- server 列表。
- transport：stdio、http、sse。
- 状态：connected、initializing、deferred、failed、disabled。
- command、args、url。
- env keys、headers keys。
- 工具、prompts、resources 数量。
- OAuth 状态。
- 启用/禁用。
- 重连。
- 清除认证。
- 信任 read-only tools。
- 查看 server tools。

HCode 复用 Codex app-server 的 MCP 协议，不做第二套 MCP runtime。

### Skills

Skills 设置页覆盖：

- Codex skills。
- HCode skills。
- skill roots。
- scope。
- enabled 状态。
- runAs。
- 添加 skill 路径。
- 移除 skill 路径。
- 刷新 skills。
- 查看 skill 内容。
- HCode skill 推荐。

HCode 内置技能至少包括：

- `hcode-arkts-fix`。
- `hcode-arkui-state`。
- `hcode-webview-debug`。
- `hcode-video-performance`。
- `hcode-migration`。
- `hcode-appgallery-launch`。

如果某个 skill 还未实现，应在产品规格中作为缺口列出，不应从设置结构中省略。

### 插件

插件设置页覆盖：

- 已安装插件。
- 可用插件。
- 插件来源。
- 启用/禁用。
- 安装、卸载、更新。
- dry-run 安装计划。
- plugin doctor。
- 插件包含的 skills、hooks、MCP servers。
- 插件 warning/error。

插件使用 Codex app-server 既有 `plugin/*` API 和 config 写入能力，不复制 Reasonix 插件系统。

### Bot 连接

Bot 设置页是完整产品规格的一部分，视觉按 Codex 设置页，功能覆盖 Reasonix 中有价值的 Bot 管理入口。

需要规划：

- 总开关。
- 默认模型。
- 默认审批模式。
- 默认 workspace。
- 最大步骤数。
- 消息 debounce。
- 队列模式。
- 控制服务地址。
- pairing 设置。
- 允许用户、群、审批人、管理员。
- QQ 连接。
- 微信连接。
- 飞书 / Lark 连接。
- token/env key 设置。
- secret 是否已配置。
- 连接状态。
- 安装/配对流程。
- 测试连接。
- 诊断连接。
- 会话映射。

Bot 的真实消息网关、远程任务和团队协作运行时属于 HCode 正式能力。客户端规格必须完整包含设置 UI、数据模型、状态展示和交互结构，QQ、微信、飞书 token 使用本机加密 secrets，配置文件只保存 `secret_ref`。

### 权限与审批

权限页覆盖：

- 默认审批模式。
- 自动审核。
- full access 运行策略。
- workspace-write。
- read-only。
- permission profiles。
- 文件系统 allow/ask/deny 规则。
- 网络权限。
- session 级权限。
- turn 级权限。
- command approval。
- network approval。
- MCP tool approval。
- destructive tool 提示。

权限页必须和 app-server 的 approval request、permissions request、config requirements、permission profile 语义一致。

### 沙箱与网络

沙箱与网络页覆盖：

- shell interpreter。
- sandbox 模式。
- network access。
- workspace root。
- allow write roots。
- effective write roots。
- Windows sandbox 状态。
- remote sandbox 约束。
- proxy mode。
- proxy URL。
- no proxy。
- 企业网络限制。

HCode 不绕过 Codex sandbox。Harmony 工具链执行也必须经过 Codex execpolicy / approval。

### Git 与工作树

Git / 工作树设置页覆盖：

- 当前 branch。
- checkout。
- 工作树列表。
- 新建工作树。
- 删除/清理工作树。
- 变更检测。
- 默认 diff 行为。
- 提交前 review。
- GitHub CLI 状态。
- CI 状态展示。
- 线程与 worktree 关联。

这部分视觉和语义参考 Codex 客户端，不迁移 Reasonix 的整体项目树风格。

### 环境与工具链

环境页覆盖：

- 本地环境。
- 远程环境。
- Windows 原生、WSL、Linux、macOS。
- DevEco Studio 路径。
- hvigor / hvigorw 路径。
- ohpm 路径。
- hdc 路径。
- hilog 路径。
- PATH 检测。
- 工具版本。
- 重新检测。
- 工具不可用诊断。

HCode 已有 `codex-hcode-tools` 的检测和命令模型。完整客户端通过 `hcodeTools/detect`、`hcodeTools/buildCommand` 和 `command/exec` 把检测、真实执行、日志捕获和诊断闭环接入 app-server/approval。

### HCode Harmony

HCode 专属设置页覆盖：

- Harmony 项目识别规则。
- OpenHarmony docs 源仓库。
- docs 本地 clone 路径。
- docs index 路径。
- docs source commit。
- 诊断日志保留策略。
- ArkTS 诊断规则开关。
- WebView debug 规则开关。
- Video performance 规则开关。
- 迁移复刻目标路径策略。
- AppGallery 上架检查项。

已落地的 `hcodeDocs/*`、`hcodeProject/analyze`、`hcodeDiagnostics/summarize`、`hcodeMigration/plan` 是这些页面的基础 API。

### Hooks 和自动化

Hooks 页覆盖：

- user / project scope。
- hook path。
- trust 状态。
- pre tool use。
- post tool use。
- shell 自动化。
- 启用/禁用。
- 保存和校验。
- managed hooks 约束。

这部分复用 Codex config/hook 能力。

### 浏览器和电脑操控

继承 Codex 客户端能力：

- 浏览器控制开关。
- 浏览器权限。
- 电脑操控开关。
- Windows 应用控制权限。
- 关联工具状态。

HCode 不应把这些能力隐藏，因为 Harmony 开发、文档查询、DevEco 调试和网页登录可能都需要它们。

### 归档、数据和更新

覆盖：

- 已归档对话。
- 回收站。
- 导入/导出对话。
- 导入其他 AI 应用工作内容。
- 清理缓存。
- 日志导出。
- 诊断报告。
- 当前版本。
- 更新检查。
- 遥测开关。
- 聚合质量指标开关。

## HCode 垂直工作流

### 项目识别和分析

用户打开项目后，HCode 应自动或按需识别：

- 是否 HarmonyOS / OpenHarmony 项目。
- 项目类型：Harmony App、OpenHarmony App、HAR、HSP、多模块 workspace、迁移源项目。
- 模块结构。
- ArkTS roots。
- 页面、组件、API、状态管理、资源目录。
- 构建配置和 manifest。
- 风险和建议。

UI 入口：项目环境卡片、右侧 HCode inspector、command palette、项目设置页。

### 构建诊断

构建诊断必须覆盖：

- hvigor build。
- ohpm install。
- hdc list targets。
- hdc install。
- hilog read。
- stdout/stderr 捕获。
- ArkTS 错误分类。
- hvigor 配置错误。
- ohpm 依赖错误。
- hdc 设备/安装错误。
- hilog error log。
- 中文诊断报告。
- 修复 patch 和重跑验证。

真实执行必须走 Codex execpolicy / approval。未接入真实执行前，客户端仍应规划完整面板和数据模型。

### OpenHarmony 文档

docs 能力覆盖：

- 官方 Gitee docs 源。
- 本地外部 clone。
- 图片过滤后的轻量 index。
- source URL。
- source commit。
- 标题、headings、snippet。
- 搜索结果。
- `@docs` composer 引用。
- docs 结果作为 agent 上下文注入。

### 迁移复刻

迁移面板覆盖：

- Android、React Native、Flutter、小程序、Web/H5 源项目识别。
- 页面映射。
- 组件映射。
- API 映射。
- 状态映射。
- 资源映射。
- 风险。
- 任务计划。
- 目标 Harmony 工程路径。
- skeleton 生成和写入审批。

## Reasonix 功能迁移清单

### 吸收

- 上下文统计和 usage breakdown。
- 底部 token 命中率、费用、余额展示。
- 更完整的 provider/model 设置项。
- Bot 连接设置 UI。
- MCP / Skills / Plugins / Memory 的管理中心思路。
- 命令面板和任务模板。
- 会话恢复、任务状态和后台任务提示。

### 不吸收

- Reasonix 的整体视觉风格。
- Reasonix 顶部多标签作为主导航。
- Reasonix Go kernel。
- Reasonix provider runtime。
- Reasonix patch/exec 内核。
- 会造成 HCode 双内核的调度逻辑。
- 未经审查的源码复制。

## App-server 对接矩阵

### 已有 Codex API

- `initialize` / `initialized`。
- `thread/start`、`thread/list`、`thread/read`、`thread/resume`、`thread/fork`。
- `turn/start`、`turn/steer`、`turn/interrupt`。
- `item/*`、`turn/*`、`thread/*` notifications。
- `item/commandExecution/requestApproval`。
- `item/permissions/requestApproval`。
- `config/read`、`config/write`、`config/batchWrite`。
- `configRequirements/read`。
- `model/list`。
- `modelProvider/capabilities/read`。
- `plugin/list`、`plugin/installed`、`plugin/read`、`plugin/install`、`plugin/uninstall`。
- `skills/config/write`。
- `mcpServerStatus/list`、`mcpServer/oauth/login`、`mcpServer/tool/call`。
- `memory/reset`、`thread/memoryMode/set`。
- `account/read` 仅用于显示 Codex account 状态，不作为 HCode 默认登录路径。

### 已有 HCode API

- `hcodeProvider/defaults/list`。
- `hcodeProvider/config/validate`。
- `hcodeProvider/config/read`。
- `hcodeProvider/config/write`。
- `hcodeProvider/recommend`。
- `thread/start` / `thread/resume` / `thread/fork` 支持 `modelProvider: "hcode:<providerId>"`。
- `hcodeDocs/index/summary`。
- `hcodeDocs/search`。
- `hcodeProject/analyze`。
- `hcodeDiagnostics/summarize`。
- `hcodeMigration/plan`。

### HCode 后端能力状态

- HCode secrets 层：`hcodeSecrets/value/write`、`hcodeSecrets/value/status`、`secret_ref` 运行时解析。
- HCode settings 聚合 API：`hcodeSettings/read`。
- HCode Bot settings 持久化 API：`hcodeBot/config/read`、`hcodeBot/config/write`。
- Bot runtime readiness：`hcodeBot/status/read`、`hcodeBot/control` 覆盖 QQ、微信、飞书连接状态。
- HCode toolchain detect app-server API：`hcodeTools/detect`。
- Harmony 工具执行入口：`hcodeTools/buildCommand` 生成 argv，客户端通过 Codex approval/execpolicy 的 `command/exec` 路径执行。
- OpenHarmony docs index/search：`hcodeDocs/index/summary`、`hcodeDocs/search`。
- AppGallery 检查 API。
- 迁移 skeleton 生成和写入 API，必须 approval。
- context/usage 聚合 API，用于稳定展示右侧统计和底部费用。

## 完整验收标准

### 体验验收

- 主界面观感接近 Codex 客户端，而不是 Reasonix。
- 中央任务区保持清爽、可读、以 agent 工作流为中心。
- 输入区为 Codex-like 浮动 composer。
- 设置页为 Codex-like 全页设置中心。
- Reasonix 能力只以局部功能吸收的方式出现。

### 功能验收

- 用户可配置 HCode provider，并通过 `hcode:<providerId>` 启动任务。
- 用户不需要 Codex/OpenAI 登录即可使用已配置的 HCode provider。
- thread / turn / item 事件能完整渲染。
- approval、permission request、diff、tool output 能交互处理。
- 设置中心包含本文档定义的全部分类。
- 模型、供应商、密钥、记忆、MCP、Skills、Plugins、Bot、权限、沙箱、网络、Git、环境、Harmony 工具链均有明确页面和数据模型。
- HCode 项目分析、诊断、docs 搜索、迁移规划能从主流程进入。
- 不显示或保存明文 secret。

### 工程验收

- 客户端代码模块边界清晰：app-server client、thread state、transcript、settings、provider、Harmony panels、usage stats 分离。
- 使用 app-server schema/types 作为协议边界，避免手写不受控 wire shape。
- Reasonix 代码只作参考，不复制进入 HCode 主线。
- 新增 API 必须更新 app-server docs 和 schema fixture。
- UI 变更必须有构建、类型检查和针对关键 reducer/interaction 的测试。
- 完成一个可闭环模块后再统一运行 scoped verification，避免每个小改动重复跑全量测试。

## 施工原则

本文档定义完整产品目标。实际开发可以按依赖顺序实施，但每个施工步骤都必须满足：

- 不把缺失能力隐藏为“不需要”。
- 不把中间状态包装成完整客户端。
- 不因后端未完成而从产品规格中删除设置页或入口。
- 不为追求短期可跑而引入第二套 Agent Core。
- 不在 UI 中伪造真实运行状态、费用、token 或连接状态。
- 所有运行期状态必须来自真实 app-server、CodexCLI 或本机加密 secrets；未返回的数据只显示为未返回、未配置或不可用，不以占位数据冒充真实能力。
