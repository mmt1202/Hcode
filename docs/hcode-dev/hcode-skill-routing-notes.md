# HCode Skill Routing Notes

## 当前定位

`codex-rs/hcode-skills` 是 HCode Skill / Knowledge 的路由模型。

它不调用模型、不执行工具、不生成 patch，只负责把已有结构化信息转换成：

- 应使用的 HCode Skill。
- 应读取的 Knowledge 文件。
- 后续动作建议。

## 输入

- `ToolDiagnostic` / `ToolDiagnosticKind`：来自 `codex-hcode-tools` 的结构化工具输出。
- `ProjectReport` / `ProjectRisk`：来自 `codex-hcode-harmony` 的项目分析结果。
- `MigrationReport` / `MigrationRisk`：来自 `codex-hcode-migration` 的迁移复刻报告。

## 输出

- `HcodeSkillRoutingReport`
- `HcodeSkillRoute`
- `HcodeSkill`
- `HcodeKnowledge`

## 当前映射

- ArkTS 编译错误 -> `hcode-arkts-fix` + ArkTS / ArkUI knowledge。
- hvigor 配置错误 -> `hcode-arkts-fix` + hvigor knowledge。
- ohpm / hdc 错误 -> `hcode-arkts-fix` + toolchain knowledge。
- hilog WebView 日志 -> `hcode-webview-debug` + WebView/toolchain knowledge。
- hilog video/player/swiper 日志 -> `hcode-video-performance` + video/toolchain knowledge。
- 缺少状态管理结构 -> `hcode-arkui-state` + ArkUI state knowledge。
- 迁移源栈未知 / Android 原生 API / 跨端 bridge / 路由缺失 / 资源复核 -> `hcode-migration` + migration knowledge。
- 迁移中的复杂状态管理 -> `hcode-arkui-state` + ArkUI state + migration knowledge。

## 边界

- 不绕过 approval。
- 不直接执行 HarmonyOS 工具链。
- 不读取密钥或登录态。
- 后续接 app-server 时应保持输出字段稳定。

## 验证状态

- `just test -p codex-hcode-skills`: 4/4 通过。
- `cargo check -p codex-hcode-migration -p codex-hcode-skills -p codex-hcode-cli`: 通过。
- `just fix -p codex-hcode-skills`: 通过。
