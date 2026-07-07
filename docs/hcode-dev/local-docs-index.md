# 本地需求文档索引

来源目录: `D:\Hcode\docs\需求文档`

## 已读取文档

- `00-文档索引.md`: v10 文档包说明和执行方式。
- `01-产品定位与路线总览.md`: HCode 定位为 HarmonyOS/OpenHarmony 垂直 AI 开发工作台。
- `02-当前项目状态与开发前提.md`: 当前项目已包含 Codex 源码、需求文档和 Reasonix 参考源码。
- `03-Codex与Reasonix参考边界.md`: Codex 为底座，Reasonix 只做功能参考。
- `04-全量需求范围边界.md`: 保留 Codex 能力，新增 Harmony 垂直能力，不做外部壳或 Go Core。
- `05-用户角色与核心场景.md`: Harmony 开发、跨端迁移、团队和企业场景。
- `06-功能需求规格说明.md`: FR-001 到 FR-009，当前优先 FR-001/FR-002/FR-009。
- `07-非功能需求与质量门禁.md`: 最小侵入、可测试、安全、性能、中文体验。
- `08-技术架构设计-Codex源码二开版.md`: 第一阶段新增 `codex-rs/hcode-harmony`。
- `09-Codex源码模块映射与HCode增强点.md`: Codex 主链路模块和 HCode 增强边界。
- `10-HarmonyOS垂直能力设计.md`: Project Detector、Analyzer、Toolchain、Diagnostic、Knowledge、Skills。
- `11-HCode桌面端产品设计.md`: 后续 HCode Desktop/Studio 信息架构。
- `12-数据模型与状态存储设计.md`: `ProjectInfo`、`ProjectType`、`HarmonyModuleInfo` 等模型。
- `13-Skill-Knowledge-Tool体系设计.md`: Skill/Knowledge/Tool 分工。
- `14-插件与Skills使用策略.md`: Superpowers、Context7/Find Docs、GitHub、Browser/Computer 等使用边界。
- `15-模型与供应商配置设计.md`: 不重写 Codex model-provider。
- `16-Reasonix优秀功能迁移评估框架.md`: 只参考，不复制源码，不引入第二套内核。
- `17-P0任务拆解-项目基线与自动执行框架.md`: 过程文档、源码映射、Reasonix 扫描、基本检查。
- `18-P1任务拆解-Harmony项目识别与报告.md`: 新增 crate、ProjectDetector、fixtures、Windows 路径测试。
- `19-P2任务拆解-Harmony工具链与诊断闭环.md`: 后续 hvigor/ohpm/hdc/hilog。
- `20-P3任务拆解-Skill知识库与ArkTS修复.md`: 后续 ArkTS/ArkUI/WebView/Video Skills。
- `21-P4任务拆解-HCode桌面端.md`: 后续 app-server 和桌面工作台。
- `22-P5任务拆解-迁移复刻引擎.md`: 后续多端迁移 IR。
- `23-P6任务拆解-协作远程与商业化.md`: 后续团队、远程任务、审计。
- `24-完整任务看板.md`: P0-P6 总任务板。
- `25-开发规范与代码改造原则.md`: 最小侵入、禁止深改和禁止复制 Reasonix。
- `26-测试验收方案.md`: P0/P1 验收要求。
- `27-风险清单与决策记录.md`: 已定决策与风险。
- `28-HCode命名与品牌资产规范.md`: HCode 品牌命名边界。
- `29-需求ID到任务ID追踪矩阵.md`: FR/NFR 到任务映射。
- `30-v10执行说明.md`: v10 要求自动执行、修改代码、运行检查、更新报告。

## 本轮有效目标

- 建立 `docs/hcode-dev` 过程文档。
- 扫描 Reasonix 源码并记录参考边界。
- 分析 Codex 主链路与 HCode 扩展点。
- 新增独立 `codex-hcode-harmony` crate。
- 实现 HarmonyOS/OpenHarmony 项目识别第一版。
- fixtures 覆盖标准 Harmony、多模块、非 Harmony、疑似项目、HAR、HSP、OpenHarmony、Windows 路径等 10 类场景。
- 通过 `cargo check -p codex-hcode-harmony` 和 `just test -p codex-hcode-harmony`。
