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

### `hcode docs sync-openharmony [--target <DIR>] [--repo-url <URL>] [--branch <BRANCH>] [--dry-run]`

为 OpenHarmony 官方文档准备外部 checkout。

- 默认仓库: `https://gitee.com/openharmony/docs`
- 默认目标目录: `external/openharmony-docs`
- 目标目录不存在时规划 `git clone --depth 1`。
- 目标目录已有 `.git` 时规划 `git pull --ff-only`。
- `--dry-run` 只输出同步计划，不执行 git。

### `hcode docs index-openharmony [--source <DIR>] [--output <DIR>] [--source-url <URL>] [--commit <REV>]`

扫描 OpenHarmony docs markdown 并生成轻量索引。

- 默认 source: `external/openharmony-docs`
- 默认 output: `knowledge/hcode/openharmony-index`
- 输出文件: `openharmony-docs-index.json`
- 过滤 markdown 图片节点，不把图片链接、图片 alt 文本或完整图片资源写入索引。
- 索引记录 relative path、title、headings、keywords、snippet、source URL 和 commit。

### `hcode docs search-openharmony --query <TEXT> [--index <DIR>] [--limit <N>]`

读取轻量索引并返回匹配的官方文档路径、来源 URL、命中词和分数。

## 当前边界

- 不登录 Codex。
- 不读写任何模型 key。
- Provider 命令只校验密钥引用，不读取真实环境变量值。
- 不直接执行 `hvigor` / `ohpm` / `hdc` / `hilog`。
- docs 同步命令只执行用户显式调用的 git clone/pull；可用 `--dry-run` 预览命令。
- docs 索引命令不把完整 OpenHarmony docs 或图片复制进主仓库。
- 不直接执行迁移生成器或写入目标 Harmony 工程。
- 不绕过 Codex execpolicy / approval。
- app-server v2 当前只接入 provider 只读 API，docs API 尚未接入。

## 验证状态

- `just test -p codex-hcode-cli`: P6 docs 命令加入后 13/13 通过。
- `just test -p codex-hcode-provider`: 7/7 通过。
- `just test -p codex-hcode-docs`: 3/3 通过。
- `cargo check -p codex-hcode-docs -p codex-hcode-cli`: 通过。
- `just fix -p codex-hcode-provider`: 通过。
- `just fix -p codex-hcode-docs`: 通过。
- `just fix -p codex-hcode-cli`: 通过。
- `just bazel-lock-update`: 未通过，本机缺少 `bazel` 命令。

## 下一步

1. 把 docs 索引搜索能力接入 app-server v2 和 Desktop 文档检索界面。
2. 把 provider 配置能力接入 Desktop 模型配置页和 secrets 层。
3. 增加迁移 skeleton 生成边界，但写入目标工程仍经 Codex approval/execpolicy。
4. 接入真实 Harmony 工具命令执行适配时，仍必须经过 Codex approval/execpolicy。
