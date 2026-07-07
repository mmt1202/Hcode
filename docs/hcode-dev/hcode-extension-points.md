# HCode 扩展点

## 当前已落地扩展点

- `codex-rs/hcode-harmony`: 独立 Rust crate，负责 HarmonyOS/OpenHarmony 项目识别。
- `docs/hcode-dev`: 过程文档和执行报告目录。

## P1 后续扩展

- Project Analyzer: 基于 `ProjectInfo` 分析页面、组件、状态、接口层和风险。
- Analysis Report: 输出中文项目分析报告 schema，后续可由 CLI/app-server 调用。

## P2 工具链扩展

- `codex-rs/hcode-tools`: 后续新增 hvigor、ohpm、hdc、hilog 工具封装。
- 设计原则: 复用 Codex exec/app-server 执行链路，不绕过 execpolicy、approval、sandbox。

## P3 Skill / Knowledge 扩展

- `skills/hcode`: ArkTS Fix、ArkUI Page、WebView Debug、Video Performance、Migration、AppGallery Launch。
- `knowledge/hcode`: ArkTS、ArkUI、toolchain、debug、migration 知识库。

## P4 Desktop / app-server 扩展

- app-server v2 增加 Harmony 项目状态、项目分析报告、诊断报告等 API。
- HCode Desktop/Studio 展示项目结构、任务时间线、patch/diff、构建日志、Harmony 诊断面板。

## 明确禁止或需暂停确认的改动

- 删除 Codex 原有核心模块。
- 重写 `codex-core` 主流程。
- 重写 `protocol`、`patch`、`exec`、`model-provider`。
- 引入大型新依赖。
- 直接复制 Reasonix 源码。
- 读取或修改 API key、token、账号、认证文件。
- commit、push、发布。
