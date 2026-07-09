# HCode 扩展点

## 当前已落地扩展点

- `codex-rs/hcode-harmony`: HarmonyOS/OpenHarmony 项目识别与分析。
- `codex-rs/hcode-tools`: hvigor、ohpm、hdc、hilog 工具检测、命令模型和诊断摘要。
- `codex-rs/hcode-cli`: `hcode` 命令入口。
- `codex-rs/hcode-skills`: HCode skill/knowledge 路由。
- `codex-rs/hcode-migration`: 迁移复刻 IR、规划和骨架生成。
- `codex-rs/hcode-provider`: provider 配置、安全校验、默认模板和推荐。
- `codex-rs/hcode-docs`: OpenHarmony docs 同步、索引和搜索。
- `apps/hcode-desktop`: 桌面客户端 renderer、runtime client、工作区页面、设置中心和 Codex-like 主壳。
- `docs/hcode-dev`: 过程文档和执行报告目录。

## 正式产品扩展边界

- Project Analyzer 与分析报告：作为 CLI / app-server / 桌面端正式能力，而不是实验分支。
- HCode Desktop / Studio：展示项目结构、任务时间线、patch/diff、构建日志、Harmony 诊断面板、上下文统计、Bot、Provider、Docs、Migration、Skills、Plugins、MCP。
- HCode app-server v2：承载 provider、docs、workflow、settings、secrets、bot、toolchain 等正式 API。
- `skills/hcode`: ArkTS Fix、ArkUI State、WebView Debug、Video Performance、Migration、AppGallery Launch。
- `knowledge/hcode`: ArkTS、ArkUI、toolchain、debug、migration 和 OpenHarmony docs 轻量索引。

## 改造原则

- 复用 Codex exec/app-server 执行链路，不绕过 execpolicy、approval、sandbox。
- 复用 Codex Agent Core，不引入第二套 agent/kernel。
- Provider、Bot、Secrets、Docs、Migration、Toolchain 都走 HCode 正式 API 和桌面端真实数据链路。
- 缺失能力可以作为明确缺口记录，但不能通过 mock、seed、Web 预览或缩水设置页伪装成完整产品。

## 明确禁止或需暂停确认的改动

- 删除 Codex 原有核心模块。
- 重写 `codex-core` 主流程。
- 重写 `protocol`、`patch`、`exec`、`model-provider`。
- 引入大型新依赖。
- 直接复制 Reasonix 源码。
- 读取或修改 API key、token、账号、认证文件。
- commit、push、发布。
