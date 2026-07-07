# HCode CLI Notes

## 当前定位

`codex-rs/hcode-cli` 是 HCode 的本地可调用入口第一版。

目标不是替换 Codex 主 CLI，也不是直接接入 app-server，而是先把已经完成的 HCode Harmony 能力变成一个可独立调用的薄入口，便于后续：

- 接桌面端。
- 接 app-server API。
- 做自动任务流中的本地调用。

## 当前命令

### `hcode project detect [PROJECT_ROOT]`

调用 `codex_hcode_harmony::ProjectDetector`，输出中文项目识别摘要。

### `hcode project analyze [PROJECT_ROOT]`

调用 `codex_hcode_harmony::ProjectAnalyzer`，输出中文项目分析摘要。

### `hcode tools detect --workspace <DIR> [--candidate <PATH>...] [--no-path-env]`

调用 `codex_hcode_tools::HarmonyToolRegistry::detect_from_paths`，输出工具链检测摘要。

- 默认会从 PATH 里收集实际存在的 `hvigor` / `ohpm` / `hdc` / `hilog` 文件。
- `--candidate` 用于补充显式候选路径。
- `--no-path-env` 用于只看显式候选路径。

### `hcode diagnostics summarize --tool <TOOL> --exit-code <CODE> ...`

将已捕获的 stdout/stderr 转成 HCode 中文诊断摘要。

支持：

- `--stdout` / `--stdout-file`
- `--stderr` / `--stderr-file`

### `hcode skills route-diagnostics --tool <TOOL> --exit-code <CODE> ...`

先复用 diagnostics 解析，再调用 `codex_hcode_skills::HcodeSkillRouter` 输出推荐的 HCode Skill 和 Knowledge 文件。

### `hcode skills route-project [PROJECT_ROOT]`

调用 `ProjectAnalyzer` 后按项目结构风险推荐 HCode Skill 和 Knowledge 文件。

### `hcode migration detect [SOURCE_ROOT]`

调用 `codex_hcode_migration::SourceProjectDetector`，输出源项目技术栈、检测特征、页面/组件/路由/API/状态/资源文件统计。

### `hcode migration plan [SOURCE_ROOT] --target <TARGET_PROJECT>`

调用 `codex_hcode_migration::MigrationAnalyzer`，输出迁移复刻报告：

- 源技术栈。
- 页面/组件/路由/API/状态/资源映射数量。
- 风险等级与人工处理点。
- 任务计划与目标路径提示。

### `hcode skills route-migration [SOURCE_ROOT] --target <TARGET_PROJECT>`

先生成迁移复刻报告，再调用 `codex_hcode_skills::HcodeSkillRouter` 输出推荐的 HCode Skill 和 Knowledge 文件。

### `hcode providers list-defaults`

输出 HCode 内置 provider 模板，包括 OpenAI-compatible、DeepSeek、Qwen、本地模型和企业网关。

### `hcode providers validate-config <FILE>`

校验 HCode provider TOML 配置:

- 禁止 `api_key`、`bearer_token`、`experimental_bearer_token` 明文密钥。
- 允许 `env_key` 环境变量名。
- 允许 `secret_ref` 作为后续 secrets 层引用。
- 不读取真实环境变量值。

### `hcode providers recommend --task <TASK> [--config <FILE>]`

根据 HCode 任务推荐 provider。当前任务包括:

- `source-analysis`
- `arkts-fix`
- `documentation`
- `migration`
- `log-diagnosis`
- `ui-design`

## 当前边界

- 不登录 Codex。
- 不读写任何模型 key。
- Provider 命令只校验密钥引用，不读取真实环境变量值。
- 不直接执行 `hvigor` / `ohpm` / `hdc` / `hilog`。
- 不直接执行迁移生成器或写入目标 Harmony 工程。
- 不绕过 Codex execpolicy / approval。
- 暂不改 app-server v2 协议。

## 验证状态

- `just test -p codex-hcode-cli`: P4 provider 命令加入后 11/11 通过。
- `just test -p codex-hcode-provider`: 7/7 通过。
- `cargo check -p codex-hcode-provider -p codex-hcode-cli`: 通过。
- `just fix -p codex-hcode-provider`: 通过。
- `just fix -p codex-hcode-cli`: 通过。

## 下一步

1. 把 provider 配置能力接入 app-server v2 和 Desktop 模型配置页。
2. 增加迁移 skeleton 生成边界，但写入目标工程仍经 Codex approval/execpolicy。
3. 评估把 `hcode-cli` 能力平移到 app-server 的最小 API 面。
4. 接入真实命令执行适配时，仍必须经过 Codex approval/execpolicy。
