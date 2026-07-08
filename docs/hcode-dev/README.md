# HCode 开发过程文档

本目录记录 HCode 基于 Codex 全量源码二次开发过程中的工程产物，不替代 `docs/需求文档` 中的需求总纲。

## 当前文件

- `local-docs-index.md`: 本地需求文档索引与 P0/P1 有效目标。
- `plugin-skill-usage-report.md`: 本轮可用插件、Skills、MCP 与实际使用策略。
- `codex-source-map.md`: Codex 主链路源码入口与职责映射。
- `hcode-extension-points.md`: HCode 第一阶段和后续扩展点。
- `reasonix-feature-reference.md`: Reasonix 源码位置、许可状态与可参考功能。
- `hcode-auto-task-board.md`: HCode 自动执行任务板。
- `hcode-execution-report.md`: 本轮执行报告、命令和风险。
- `hcode-cli-notes.md`: HCode CLI 当前命令与边界。
- `hcode-skill-routing-notes.md`: Skill/Knowledge 路由模型说明。
- `hcode-migration-notes.md`: 迁移复刻引擎与 CLI/skill 设计说明。
- `hcode-provider-notes.md`: 模型供应商配置、安全边界与 provider CLI 说明。
- `hcode-docs-notes.md`: OpenHarmony 官方文档同步、轻量索引、搜索命令和 app-server docs API 说明。
- `hcode-workflow-notes.md`: Harmony 项目分析、日志诊断、迁移规划的 app-server workflow API 说明。
- `hcode-desktop-design.md`: HCode Desktop / Studio 完整产品规格，定义 Codex-like 主体验、完整设置中心、Harmony 工作流和 app-server 对接矩阵。
- `openharmony-docs-source.md`: OpenHarmony 官方文档外部仓库同步与轻量索引建议。

## 当前阶段结论

当前已完成 P0/P1/P2/P2.5/P3/P4/P5/P6/P7/P8，并已形成 HCode Desktop / Studio 完整产品规格。新增能力保持为独立 Rust crate、app-server v2 API、skills/knowledge 资源和 HCode 专属文档，不改写 `codex-core`、`patch`、`exec`、`model-provider` 主流程；后续 Desktop 实现必须以 Codex-like 主体验为基准，并消费已落地的 provider、docs、workflow API。
