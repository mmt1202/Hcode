# HCode 项目需求与进度总览

文档版本：v1.1  
基线日期：2026-07-15  
文档状态：当前项目的需求与进度总入口  
维护规则：只在一个“大需求”或“阶段里程碑”达到出口条件后更新完成度；小功能、单个按钮、单条测试和局部修复不单独调整百分比。

## 1. 文档目的

本文档回答四个问题：

1. HCode 最终要做成什么产品。
2. 产品必须包含哪些大功能，哪些内容明确不做。
3. 每个大需求当前完成到什么程度，证据是什么，还有什么没有闭环。
4. 以后以什么标准判断一个大需求可以更新为“完成”。

`docs/需求文档/00-30`、`docs/hcode-dev` 和 `docs/superpowers/plans` 保留为专题设计、任务拆解和执行记录；本文档是面向项目负责人查看全局进度的唯一总表。

所有可追踪子功能见 `32-HCode全量功能需求清单.md`。31 号文档管理大需求和总体进度，32 号文档负责逐项防遗漏。

## 2. 最终目标

HCode 是基于 `openai/codex` 全量源码二次开发的 HarmonyOS / OpenHarmony 垂直 AI 开发工作台。

最终交付必须同时满足：

- 保留 Codex/HCode 单 Agent Core，不引入第二套 Core、第二套任务状态或第二套工具执行内核。
- 保持 `codex-rs/apps/hcode-desktop` 为正式客户端主体，从 `Agentcode/` 直接迁移成熟前端功能。
- 迁入组件通过现有 HCode Runtime/Controller 连接 app-server v2，继承 Codex 的线程、工具、审批、Patch、Sandbox、Skills、MCP、Plugins、Memory 和 Provider 能力。
- Reasonix 只作为交互标准，cdesktop 等项目只作为局部能力参考；不得引入它们的 Core、Provider Runtime 或执行内核。
- 形成 HarmonyOS 项目识别、工程分析、依赖安装、构建、ArkTS/ArkUI 诊断、设备与日志、文档检索、迁移和上架检查的完整工作流。
- 能生成 Windows 可安装客户端，并在全新安装环境中完成 Provider 配置、打开项目、发起真实任务、执行工具、处理审批、查看 Diff、继续任务和使用 Harmony 能力。
- 所有产品状态来自真实 Runtime，不使用 mock transport、seed task、假 usage、假连接或假执行结果冒充完成。

## 3. 产品边界与架构约束

### 3.1 必须坚持

- Codex 是唯一 Core；多 Agent 是同一 Core 内的任务协作能力，不是多个 Core。
- 现有 HCode Electron + React + TypeScript 工程是正式桌面产品主体，不是临时 Web 演示页。
- Renderer 和迁入组件只通过现有 HCode Runtime/app-server 调用真实能力。
- HCode 新概念优先放入独立 Rust crate、app-server v2 API、桌面 Feature、Skill 或 Knowledge，避免继续膨胀 `codex-core`。
- Provider 密钥必须进入本机安全存储或安全引用，app-server 和 UI 不回显明文。
- 工具执行必须保留 Codex approval、exec policy、sandbox 和审计边界。
- AionUi 是成熟客户端代码的主要迁移来源；迁入代码的 Apache-2.0 LICENSE、NOTICE 和归属声明必须保留。
- `codex-rs/apps/hcode-desktop` 继续承载 app-server transport、协议类型、Provider、Harmony 专属能力和新迁入的成熟客户端功能。
- Reasonix、cdesktop、OpenCode 等不作为产品主体；只吸收与单 Core 兼容的交互或局部客户端能力。

### 3.2 当前不做

- 不从零重写 Agent Core。
- 不引入 Go Core、Wails 主路线或外部调用 Codex 的薄壳。
- 不新建第二个 HCode Desktop 工程；不在现有客户端中重复手写参考项目已有的成熟桌面能力。
- 不把 AionCore、AionUi 自有 Provider 执行链或本地任务状态源带入 HCode 产品运行时。
- 不删除或绕过 Codex 的 Patch、Approval、Exec、Sandbox、Model Provider 主链路。
- 不把“页面存在”“能显示静态数据”当作需求闭环。
- 不在许可证未确认时复制参考仓库代码。

## 4. 进度计算与状态定义

### 4.1 证据等级

| 等级 | 含义 | 可支持的结论 |
|---|---|---|
| E0 | 只有想法或文档 | 未开始 |
| E1 | 数据模型、接口或页面骨架存在 | 已设计/已起步 |
| E2 | 主要代码实现，存在针对性测试 | 已实现，尚未集成验收 |
| E3 | 跨模块集成、类型检查和自动化测试通过 | 基本完成，尚未真实环境闭环 |
| E4 | 生产构建/安装包成功，真实环境主链路通过 | 大需求完成 |

### 4.2 状态定义

- `未开始`：0%-9%。
- `起步`：10%-39%，只有部分模型、接口或界面。
- `进行中`：40%-69%，主体存在，但主链路或关键场景未闭环。
- `基本完成`：70%-89%，主要功能和自动化验证已具备，仍缺真实环境或发行验收。
- `完成`：90%-100%，达到该需求的全部出口条件并保留可复核证据。

任何需求只要缺少真实环境验收，就不能仅凭单元测试记为 100%。

## 5. 项目总体进度

当前综合完成度：**45%（后端和 HCode 专属能力已有基础，成熟客户端功能正在并行迁入现有 HCode Desktop）**。

2026-07-15 客户端架构纠偏后重新计算：现有客户端继续作为正式产品，但简单页面不再被当作成熟功能完成证据；只有迁入并接通真实 Runtime 后才计入完成度。

该百分比按下表权重计算，不按代码行数或小任务数量计算。

| ID | 大需求 | 权重 | 当前完成度 | 加权贡献 | 状态 |
|---|---|---:|---:|---:|---|
| R1 | 单 Core 与 HCode Runtime 架构 | 10% | 85% | 8.5% | 基本完成 |
| R2 | 成熟功能迁入与桌面壳 | 15% | 20% | 3.0% | 起步 |
| R3 | 真实任务、时间线与 Composer 主链路 | 15% | 60% | 9.0% | 进行中 |
| R4 | Provider、Secrets 与设置中心 | 10% | 50% | 5.0% | 进行中 |
| R5 | Harmony 工程与工具链闭环 | 15% | 55% | 8.25% | 进行中 |
| R6 | Skills、Knowledge、Docs 与扩展能力 | 5% | 55% | 2.75% | 进行中 |
| R7 | 多端迁移复刻引擎 | 10% | 40% | 4.0% | 进行中 |
| R8 | Bot、自动化与外部协作入口 | 8% | 35% | 2.8% | 起步 |
| R9 | 安装包、升级、质量与合规 | 7% | 20% | 1.4% | 起步 |
| R10 | 团队、远程任务与企业能力 | 5% | 10% | 0.5% | 起步 |
|  | **合计** | **100%** |  | **45.2%，展示为 45%** |  |

## 6. 大需求规格与当前进度

### R1. 单 Core 与 HCode Runtime 架构

目标：HCode 只维护一套 Codex/HCode Agent Core，桌面、CLI、Bot 和自动化共享同一线程、Turn、工具、审批和 Provider 语义。

功能范围：

- 继承 Codex thread/turn、tools、patch、approval、sandbox、skills、MCP、plugins、memory 和 collaboration 能力。
- HCode 能力通过独立 crate 和 app-server v2 API 接入。
- Electron 启动随包 HCode/Codex runtime，并通过 WebSocket 使用真实 session lifecycle。
- 多 Agent 仅作为单 Core 内的协作与可观测能力，不创建第二套后端。

当前证据：

- `codex-rs/hcode-*` 独立 crates。
- `codex-rs/app-server` 中 HCode v2 API 和集成测试。
- `apps/hcode-desktop/src/app-server` 已有真实 JSON-RPC/WebSocket runtime。
- 现有客户端已验证 `thread/list`、`thread/read`、`thread/start`、`turn/start`、`turn/steer` 和通知流语义。

未闭环：

- 新安装包内 runtime 的版本兼容、异常恢复和长任务稳定性仍需最终验收。
- 需要对 Bot、自动化和协作入口进行一次统一线程语义审计。
- 需要为迁入组件建立统一 Controller，并证明产品运行时不存在外部 Core 或第二状态源。

完成出口：安装后所有入口共享同一线程和审批状态；不存在第二 Core、mock transport 或分叉状态源；断线重连和恢复任务通过真实验收。

当前完成度：**85%**。

### R2. 成熟功能迁入与桌面壳

目标：保持现有 HCode Desktop，直接迁入 Agentcode 成熟客户端功能，而不是继续复刻成熟 UI。

功能范围：

- 原生桌面标题栏、项目/任务侧栏、全局搜索、命令入口和状态栏。
- 项目、会话、运行中、审批、错误和未读状态清晰可见。
- 主任务区、Inspector Dock、设置中心和二级工作区使用统一设计系统。
- 支持浅色/深色、键盘焦点、窄窗口、可调整面板和可访问交互。
- 欢迎/新任务页保持紧凑，不使用大面积空白和巨型模板卡片。
- 记录每个迁入模块的来源，并完成 HCode 品牌、产品术语和 Runtime 适配。
- 移除 AionCore、Go bindings、自有 Provider 执行链和任何重复任务状态源依赖。

当前证据：

- `Agentcode/` 已包含 AionUi、Reasonix、cdesktop、Accomplish、Cline、Continue 等成熟参考源码。
- 现有 HCode 客户端包含真实 Runtime、协议和 Harmony 专属能力。
- 六个互斥功能域已经开始并行迁移。

未闭环：

- 项目任务、时间线 Composer、工作区工具、设置、扩展、Bot 和自动化尚未全部完成中央接线。
- 迁入代码仍需清除参考项目 Runtime 依赖并统一品牌、样式和 Controller。
- Electron 生命周期、Harmony Inspector 和发行能力仍需补齐。

完成出口：现有 HCode Desktop 包含全部成熟功能并连接真实 Runtime；不存在外部 Core、第二状态源、明显布局问题和参考品牌泄漏；迁入来源和许可证链路完整。

当前完成度：**20%**。

### R3. 真实任务、时间线与 Composer 主链路

目标：用户能在一个连续工作区中创建任务、观察 Agent 执行、干预、审批、查看结果并继续要求。

功能范围：

- 真实创建/恢复/分叉/归档任务。
- 时间线统一表达用户消息、Agent 消息、Reasoning、Plan、命令、工具调用、文件修改、审批、错误和使用量。
- 流式增量、完成事件和 Turn 快照去重，长任务使用有界窗口并稳定跟随尾部。
- Composer 支持附件、拖放、`/`、`@`、`$skill`、模型、Reasoning、Approval、发送、Steer、停止和草稿恢复。
- 时间线项目可直接打开对应 Diff、文件、终端、预览或 Harmony Inspector。

当前证据：

- 现有客户端已有 Timeline 映射、流式对账、Composer、审批和状态管理基础。
- app-server 已具备真实 thread/turn/item 主链路和通知流。

未闭环：

- 需要使用真实 Provider 跑一次长任务，并记录创建、工具、审批、Diff、继续要求和停止/恢复全过程。
- 需要把 AionUi/Reasonix 成熟时间线与 Composer 迁入现有客户端并接通当前 Runtime。
- usage/cost 聚合的完整性与多 Provider 口径仍需核对。
- 需要验证异常退出后的草稿、任务和活动 Turn 恢复。

完成出口：真实任务主链路脚本全部通过并保存运行记录；长任务无重复节点、丢事件或无限上下文；异常恢复可用。

当前完成度：**60%**。

### R4. Provider、Secrets 与设置中心

目标：用户无需依赖 Codex 账号登录即可用自己的模型 Key 完成首次接入，并能在统一设置中心维护所有运行配置。

功能范围：

- Provider presets、自定义 Base URL、默认模型、能力声明和任务推荐。
- API Key 本机安全写入、状态检查、引用解析和不回显。
- 首次启动检查 app-server、CLI runtime、Desktop shell、Provider、Skills/MCP/Plugins 和工作区。
- 设置中心覆盖 Models、Secrets、MCP、Skills、Plugins、Memory、Bot、权限、Git、环境和外观。
- 所有保存操作有校验、成功/失败反馈和不可用原因。

当前证据：

- `codex-hcode-provider`、provider app-server API、配置读写和安全回归测试存在。
- 现有客户端 Provider Onboarding 和 SettingsCenter 已接真实 runtime，可作为迁入成熟设置 UI 的数据源。
- Provider runtime overlay 可用于 thread start/resume/fork。

未闭环：

- 全新用户从零配置真实厂商 Key 的端到端验收尚未完成。
- 密钥安全存储需在打包环境验证 Windows 凭据行为和日志脱敏。
- Provider 连通性测试、模型能力不匹配提示和 Key 失效恢复需要产品化收口。
- AionUi 设置中心尚未替换为 HCode Provider、Secrets 和 config 主链路。

完成出口：至少一个云 Provider 和一个本地/兼容 Provider 完成首次配置与真实任务；日志、配置和 UI 均不泄漏密钥。

当前完成度：**50%**。

### R5. Harmony 工程与工具链闭环

目标：让 HCode 能理解并操作真实 HarmonyOS/OpenHarmony 工程，而不只是提供通用代码对话。

功能范围：

- 识别 HarmonyOS/OpenHarmony、HAR、HSP、多模块工程及关键清单文件。
- 输出模块、页面、组件、路由、API、状态、资源、构建配置、风险和建议。
- 检测并运行 ohpm、hvigor、hdc、hilog，结构化 stdout、stderr、退出码和 diagnostics。
- 诊断 ArkTS、ArkUI、装饰器、生命周期、导入、WebView 和视频性能问题。
- 支持设备发现、安装、Shell、日志分析、AppGallery 上架检查。
- 所有动作进入统一任务时间线、审批和 Inspector。

当前证据：

- `codex-hcode-harmony`、`codex-hcode-tools`、相关 fixtures 和测试存在。
- app-server 已提供项目分析、工具、诊断和 workflow API。
- Desktop 已有分析、构建、诊断、设备、Docs、迁移、上架和 WebView/视频页面及快捷命令。

未闭环：

- 需要在安装了 DevEco/Harmony 工具链的真实工程中完成 ohpm→hvigor→诊断→修复→复建闭环。
- hdc 真机安装、hilog 持续读取和中止行为需要设备验收。
- Harmony 能力仍有部分散页，需要进一步聚合到任务时间线与 HCode Inspector。
- Harmony 页面和控制器尚未接入新迁入的成熟 Inspector 和任务工作区。

完成出口：至少一个真实 Harmony 工程完成分析、构建失败诊断、代码修复、构建成功和设备/日志验证，并保留报告。

当前完成度：**55%**。

### R6. Skills、Knowledge、Docs 与扩展能力

目标：把 Harmony 专家知识和 Codex 可扩展能力变成可发现、可配置、可调用、可审计的产品能力。

功能范围：

- ArkTS Fix、ArkUI State、WebView Debug、Video Performance、Harmony Migration、AppGallery Skills。
- ArkTS/ArkUI/工具链/调试/性能/迁移 Knowledge。
- OpenHarmony 官方文档同步、轻量索引、搜索和结果引用。
- Plugins Marketplace、安装/卸载/详情；MCP OAuth、资源、工具；Skills 启停和额外根目录。
- Composer 和任务路由能选择或自动命中能力，并在时间线显示实际调用。

当前证据：

- `skills/hcode`、`knowledge/hcode`、`codex-hcode-skills`、`codex-hcode-docs` 已存在。
- docs、skills、plugins、MCP app-server API 和 Desktop 管理页已接入。
- Skills 结构校验及相关 Rust 测试已有通过记录。

未闭环：

- 需要真实任务样本验证 Skill 命中质量、知识引用正确性和修复结果。
- 文档索引更新、版本标识、缺失文档提示和大索引性能需验收。
- Plugins/MCP/Skills 的认证、安装失败恢复和权限提示需要打包环境验证。
- 成熟扩展管理界面尚未完成迁入和 Runtime 接线。

完成出口：六类 HCode Skill 均有真实成功案例；Docs 引用可追溯；扩展安装、认证、调用、禁用和卸载全链路通过。

当前完成度：**55%**。

### R7. 多端迁移复刻引擎

目标：将 Android、React Native、Flutter、小程序和 Web/H5 项目迁移为可运行的 HarmonyOS 工程，而不止生成分析报告。

功能范围：

- 识别源技术栈、页面、组件、路由、API、状态、资源和平台能力。
- 生成 Migration IR、映射、风险、任务计划和 Harmony 目标路径。
- 通过审批生成目标工程骨架和文件修改。
- 将 UI、交互、状态、网络、存储、媒体和平台能力实质转换为 ArkTS/ArkUI。
- 对目标工程执行分析、依赖安装、构建、诊断和迭代修复。
- 输出已迁移能力、视觉/交互差异、验证结果和外部阻塞。

当前证据：

- `codex-hcode-migration` 已实现源项目识别、IR、映射、风险和中文报告。
- CLI、app-server workflow、Migration Skill/Knowledge 和 Desktop MigrationPage 已接入。

未闭环：

- 当前主体仍偏“检测、规划和骨架”，尚未证明复杂页面的语义迁移和可构建结果。
- Android/RN/Flutter/小程序/H5 五类来源均缺少端到端样板工程验收。
- 视觉还原、交互一致性、平台 API 替换和人工确认边界需明确。

完成出口：每种来源至少一个代表性项目迁移到可构建 Harmony 工程；关键页面、路由、状态和资源通过验收；失败项有明确人工清单。

当前完成度：**40%**。

### R8. Bot、自动化与外部协作入口

目标：允许用户通过 QQ、微信、飞书/Lark 等入口触发或跟踪 HCode 任务，并支持桌面定时自动化，但仍共享单 Core。

功能范围：

- Bot 平台配置、Token 安全保存、连接状态、健康检查和控制。
- 外部会话映射为 Codex/HCode thread，保留消息去重、活动 Turn 和审批语义。
- 自动化任务支持一次、小时、天、周计划，工作区、Prompt、启停、立即运行、失败重试和通知。
- Bot 或自动化创建的任务可在桌面中继续处理。

当前证据：

- Bot config/status/control app-server 类型与 Desktop 控制页存在。
- Bot Gateway health/session bridge 和会话映射 UI 存在。
- Desktop 自动化持久化、调度、立即运行、失败记录和通知已实现。

未闭环：

- QQ、微信、飞书/Lark 的真实账号连接、收发消息、重复消息和断线恢复未形成验收记录。
- 审批如何安全回传外部平台仍需完成策略和 UI。
- 当前自动化依赖桌面进程，关机/退出后的补跑和系统级后台策略尚未闭环。
- AionUi 已有 Bot/定时任务能力尚未完成 HCode Runtime 改造，不能计为 HCode 已完成能力。

完成出口：至少两个真实平台完成收发消息→任务→结果回传；审批和敏感操作安全；自动化在重启、失败和错过计划后行为可预测。

当前完成度：**35%**。

### R9. 安装包、升级、质量与合规

目标：交付普通用户可安装、可升级、可卸载、可诊断的正式桌面产品。

功能范围：

- Windows x64 安装包、ZIP 和 `win-unpacked`；后续覆盖 arm64、macOS 和 Linux。
- 随包 runtime 构建、staging、manifest 和启动验证。
- 单实例、托盘、深链接、文件关联、日志、崩溃恢复、卸载和升级。
- TypeScript typecheck、Vitest、renderer build、runtime verify 和相关 Rust 测试。
- Apache-2.0/MIT 来源、NOTICE、第三方许可证和品牌资产核对。

当前证据：

- 现有 electron-builder 配置、runtime 构建/stage/verify 脚本和历史 0.1.4 安装包存在。
- 2026-07-15 新 `codex.exe` 和 HCode runtime manifest 已成功构建/刷新。
- Desktop 最新回归 28 个测试文件、72 个测试通过；类型检查和生产 renderer 构建已有通过记录。

未闭环：

- 迁入全部成熟功能后的最新 HCode 安装包尚未生成。
- 全新安装、首次配置、升级覆盖、卸载残留、托盘和深链接尚未形成完整验收记录。
- 完整 Rust workspace、Bazel lock 和第三方许可证清单仍需最终核对。

完成出口：最新版本安装包成功生成；在干净 Windows 用户环境完成安装、运行、升级和卸载；所有质量门禁和许可证审计通过。

当前完成度：**20%**。

### R10. 团队、远程任务与企业能力

目标：在个人桌面产品稳定后，支持组织级项目、远程执行、权限、审计、知识库和私有化。

功能范围：

- 团队空间、成员、角色和项目权限。
- 远程执行器、任务队列、状态同步、制品和日志。
- 审批策略、操作审计、密钥治理和企业配置。
- 团队 Knowledge、Skills、Plugins 和 Provider 策略。
- 私有化部署、更新通道、许可证和商业版本边界。

当前证据：

- Codex 底座具有部分 collaboration、remote task 和组织相关基础类型，可作为后续扩展点。
- v10 文档中已有 P6 范围定义。

未闭环：

- HCode 自有团队空间、服务端、权限模型、审计产品和部署方案尚未实质完成。
- 当前优先级低于个人桌面端、Harmony 主链路和发行闭环。

完成出口：团队试点环境中完成成员权限、远程任务、审批审计和企业配置验收，并形成部署与运维文档。

当前完成度：**10%**。

## 7. 当前里程碑与开发顺序

### M0：成熟客户端功能并行迁入与 Runtime 接线

状态：未完成，当前最高优先级。

范围：R1、R2、R3 的客户端架构迁移。

出口：

- 六个成熟功能域完成代码迁入。
- 隔离参考项目 Core、Provider Runtime、bindings 和重复执行链。
- 中央 Controller 完成项目、任务、Turn、事件、审批、配置和扩展闭环。
- 现有 HCode Desktop 使用迁入的成熟 UI 运行真实任务。

### M1：HCode Desktop 0.1.x 可安装主链路

状态：进行中。

范围：M0 完成后，R2、R3、R4、R5、R9 的发行级闭环。

出口：

- 最新 UI 生成新 `win-unpacked` 和安装包。
- 用户退出旧 HCode 后启动新包。
- 完成 Provider 配置、打开真实项目、创建任务、执行命令、审批、查看 Diff、继续要求。
- 完成一个真实 Harmony 项目的分析和构建诊断。
- 保存关键截图、日志和验收结果。

### M2：Harmony 开发闭环

状态：未完成。

范围：R5、R6。

出口：真实工程完成分析→构建→诊断→修复→复建→设备/日志验证。

### M3：迁移复刻闭环

状态：未完成。

范围：R7。

出口：五类来源的代表项目迁移为可构建 Harmony 工程。

### M4：Bot 与自动化闭环

状态：未完成。

范围：R8。

出口：真实平台消息、任务映射、审批/结果回传和重启后自动化行为通过验收。

### M5：团队与商业化

状态：规划期。

范围：R10。

出口：团队试点和私有化部署验收。

## 8. 当前最重要的未闭环项

1. 用最新 Runtime 和 UI 重新生成桌面安装包。
2. 在不破坏旧客户端草稿的前提下，退出旧 HCode 并运行新包验收。
3. 使用真实 Provider 完成完整任务、审批、Diff、继续要求和异常恢复。
4. 使用真实 Harmony 工程完成工具链闭环，而不只验证 fixtures。
5. 将 Harmony 散页结果进一步汇入统一任务时间线和 Inspector。
6. 验证 Windows 安全密钥、日志脱敏、升级、卸载、托盘和深链接。
7. 为迁移、Bot、自动化和团队能力分别建立真实样板与验收记录。

## 9. 进度更新规则

以后更新本文档必须遵守：

1. 只在 R1-R10 某个大需求达到新的证据等级，或 M1-M5 某个里程碑达到出口时更新。
2. 完成一个组件、API、按钮、测试或局部修复，只记录到执行报告或 Git 提交，不修改总百分比。
3. 更新大需求时必须同时写入：新证据、已关闭的缺口、新发现的缺口、完成度变化和日期。
4. 没有 E4 真实验收证据的大需求，原则上不得写 100%。
5. 如果后续范围增加，应先调整权重和验收标准，再计算整体进度，禁止直接抬高百分比。

## 10. 进度变更记录

| 日期 | 变更 | 影响 |
|---|---|---|
| 2026-07-15 | 建立首版总需求与进度基线 | 项目综合完成度定为 65%；M1 进入发行与真实主链路验收阶段 |
| 2026-07-15 | 客户端架构再次纠偏 | 保持现有 HCode Desktop，直接迁移 Agentcode 成熟客户端功能；六个功能域并行开发；综合完成度仍按真实成熟功能证据保持 45% |

## 11. 关联文档

- `00-文档索引.md`：需求文档目录。
- `06-功能需求规格说明.md`：早期 FR-001 至 FR-009 规格。
- `21-P4任务拆解-HCode桌面端.md`：桌面端任务拆解。
- `24-完整任务看板.md`：P0-P6 原始任务表。
- `26-测试验收方案.md`：早期阶段验收要求。
- `29-需求ID到任务ID追踪矩阵.md`：旧需求追踪关系。
- `docs/hcode-dev/hcode-auto-task-board.md`：实现级任务与历史证据。
- `docs/hcode-dev/hcode-execution-report.md`：命令、测试和风险执行记录。
- `docs/superpowers/plans/2026-07-15-hcode-desktop-ui-rebuild-roadmap.md`：当前 Desktop UI 重建路线。
- `32-HCode全量功能需求清单.md`：逐项功能、验收标准和当前基线状态。

## 12. 关键依赖

| 依赖 | 用途 | 当前约束 |
|---|---|---|
| openai/codex 源码 | 唯一 Agent Core、app-server、工具、审批和协议底座 | 上游演进可能带来协议和构建兼容成本 |
| Rust stable/MSVC | Windows HCode/Codex runtime 构建 | Release thin-LTO 耗时和内存较高 |
| Electron 28 | 正式桌面壳、preload、系统集成和发行 | 需要持续跟进安全更新与跨平台差异 |
| React 19/TypeScript/Vite | Renderer 与 ViewModel | 当前主 bundle 超过 500KB 警告，需要后续拆包 |
| electron-builder | NSIS、ZIP、DMG、AppImage 等制品 | 签名、公证和更新服务尚未完整配置 |
| Harmony/DevEco 工具链 | ohpm、hvigor、hdc、hilog 真实闭环 | 本机/CI 不一定具备完整 SDK、设备和签名环境 |
| OpenHarmony 官方 docs | 本地知识索引和检索 | 体积大，采用外部同步与轻量索引，不进入主仓库 |
| 模型 Provider | 真实任务推理能力 | Key、模型兼容、额度、价格和网络均由用户环境决定 |
| Git/GitHub CLI | 分支、Diff、PR 与 CI 工作流 | 需要用户登录和仓库权限 |
| 参考开源仓库 | UI/交互和功能研究 | 只能在许可证允许范围内参考，不引入第二 Core |

## 13. 关键风险

| 风险 | 级别 | 影响 | 应对与验收要求 |
|---|---|---|---|
| 把模块存在误判为产品完成 | 高 | 虚高进度，真实用户无法闭环 | 使用 E0-E4 证据等级，E4 前不得写 100% |
| 双 Core/双状态源 | 高 | Token 浪费、状态冲突、维护成本翻倍 | 所有入口复用 HCode app-server 与同一 thread/turn |
| Secret 泄漏 | 高 | 用户 Key/Token 暴露 | 安全存储、引用、日志脱敏和打包环境审计 |
| 工具链/命令越权 | 高 | 文件、设备或网络产生破坏 | 保留 approval、sandbox、exec policy 和审计 |
| Runtime 与 Desktop 版本不匹配 | 高 | 安装后无法连接或事件解析失败 | manifest、版本握手、兼容检查和发行前主链路测试 |
| UI 看似成熟但能力是假按钮 | 高 | 产品不可用且误导验收 | 所有状态来自真实 Runtime，不支持时明确说明原因 |
| Harmony 工具链环境不足 | 中 | 无法完成真实工程验收 | 建立标准 DevEco/SDK/设备验收机和样板工程 |
| Windows Release 构建过慢 | 中 | 发行周期长 | 利用缓存、拆分 runtime 构建、保留可验证制品 |
| Renderer bundle 继续膨胀 | 中 | 启动和更新性能下降 | 按工作区/设置页动态加载并建立体积门禁 |
| 迁移结果停留在骨架 | 高 | 核心卖点不能兑现 | 五类来源分别建立可构建样板与视觉/交互验收 |
| Bot 平台稳定性与合规 | 高 | 账号风险、消息丢失或重复执行 | 平台适配隔离、幂等、限流、重连和授权审计 |
| 自动化依赖桌面常驻 | 中 | 关机/退出后错过任务 | 明确补跑策略，后续评估系统服务或远程调度 |
| 参考仓库许可证不清 | 高 | 代码和商业化风险 | 只参考产品思路，复制前完成许可证与 NOTICE 审计 |
| 上游 Codex 合并成本 | 中 | 长期分叉难维护 | HCode 能力独立模块化，控制对 core/protocol 的改动面 |
| 团队/企业能力过早扩张 | 中 | 分散个人版主链路资源 | M1-M4 完成前只保留架构接口和需求，不抢主优先级 |
