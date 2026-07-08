# HCode Workflow Notes

## 定位

`codex-rs/app-server` 中的 HCode workflow API 是把已经存在的 Harmony 分析、日志诊断和迁移规划能力暴露给 app-server v2，供后续 HCode Desktop 统一调用。

这一层只做三件事:

- 调用 `codex-hcode-harmony` 输出项目结构分析。
- 调用 `codex-hcode-tools` 把已有 stdout/stderr 转成结构化 diagnostics。
- 调用 `codex-hcode-migration` 输出迁移映射统计、风险和任务计划。

## app-server v2 API

新增只读方法:

- `hcodeProject/analyze`: 输入 `projectRoot`，返回 Harmony 项目类型、模块/页面/组件/API/状态/路由/资源统计、风险标签、建议标签和中文摘要。
- `hcodeDiagnostics/summarize`: 输入工具类型、状态、退出码和已捕获日志，返回结构化 diagnostics 和中文摘要。
- `hcodeMigration/plan`: 输入 `sourceRoot` 和 `targetProject`，返回源技术栈、风险等级、页面/组件/路由/API/状态/资源映射数量、任务数、风险标签和中文摘要。

## 明确边界

这些 API 当前都保持只读:

- 不执行 `hvigor`、`ohpm`、`hdc`、`hilog`。
- 不绕过 Codex execpolicy / approval。
- 不写入目标 Harmony 工程。
- 不读取或修改 `.codex` auth/config。
- 不触发 Codex/OpenAI 登录。

## Desktop 接入方式

后续 Desktop 可以按下面的顺序消费:

1. 读取本地项目路径，调用 `hcodeProject/analyze` 渲染 Harmony 面板。
2. 收集构建日志或设备日志文本，调用 `hcodeDiagnostics/summarize` 渲染诊断面板。
3. 读取迁移源项目路径和目标 Harmony 工程路径，调用 `hcodeMigration/plan` 渲染迁移规划面板。

等 Desktop 需要真实执行 Harmony 工具时，应复用 Codex 既有执行链路，在 approval 边界内单独接入，而不是扩展这三个只读 API 的职责。
