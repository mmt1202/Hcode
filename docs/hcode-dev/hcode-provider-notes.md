# HCode Provider 配置说明

## 定位

HCode provider 模块用于承接“用户自配模型供应商 key/base URL”的产品方向。

当前实现不重写 Codex `model-provider`，也不接管 Codex 登录流程。`codex-hcode-provider` 负责:

- 描述 HCode 可识别的供应商配置。
- 校验配置里不能出现明文 API key。
- 将合法 provider profile 转成 Codex `ModelProviderInfo`，并强制 `requires_openai_auth = false`。
- 根据 HCode 任务类型推荐合适供应商。
- 为 Desktop / app-server 后续模型配置页面提供稳定数据模型。

## 安全边界

HCode provider 配置允许:

- `env_key`: 环境变量名，例如 `DEEPSEEK_API_KEY`。
- `secret_ref`: 本地密钥管理或企业密钥系统的引用。

HCode provider 配置禁止:

- `api_key` 明文值。
- `bearer_token` 明文值。
- `experimental_bearer_token` 明文值。
- 输出或记录真实 key。
- 修改 `.codex` auth 配置。
- 触发 Codex/OpenAI 登录。

## Provider 类型

当前模型:

- `openAiCompatible`: OpenAI 兼容接口或中转。
- `deepSeek`: DeepSeek 类型模板。
- `qwen`: Qwen 类型模板。
- `local`: 本地 OpenAI-compatible 模型。
- `enterpriseGateway`: 企业统一模型网关。

## 任务类型

当前任务策略:

- `source-analysis`: 源码分析，偏高推理和长上下文。
- `arkts-fix`: ArkTS 修复，偏代码能力和推理。
- `documentation`: 文档整理，偏低成本和长上下文。
- `migration`: 迁移复刻，偏长上下文、推理和代码能力。
- `log-diagnosis`: 日志诊断，偏推理和工具调用。
- `ui-design`: UI 设计，偏视觉和设计能力。

## TOML 示例

```toml
[[providers]]
id = "enterprise"
name = "Enterprise Gateway"
kind = "enterpriseGateway"
base_url = "https://models.example.test/v1"
env_key = "HCODE_ENTERPRISE_KEY"
default_model = "team-code-model"
capabilities = ["reasoning", "code", "longContext", "toolCalling", "enterprisePolicy"]

[[providers]]
id = "local"
name = "Local Model"
kind = "local"
base_url = "http://localhost:11434/v1"
capabilities = ["code", "lowCost", "localExecution"]

[task_strategy]
migration = ["enterprise", "local"]
documentation = ["local", "enterprise"]
```

## CLI

新增命令:

- `hcode providers list-defaults`
- `hcode providers validate-config <FILE>`
- `hcode providers recommend --task <source-analysis|arkts-fix|documentation|migration|log-diagnosis|ui-design> [--config <FILE>]`

这些命令都不会读取真实密钥值。

## app-server v2

新增 API:

- `hcodeProvider/defaults/list`: 分页返回 HCode 内置 provider 模板。
- `hcodeProvider/config/validate`: 接收 `configToml` 文本并返回校验结果；TOML 解析错误和明文 key 都作为 validation issue 返回，不回显真实 key。
- `hcodeProvider/config/read`: 从 `CODEX_HOME/hcode/providers.toml` 读取 HCode provider 配置。文件缺失时返回 `exists = false`；文件存在但校验失败时返回 `exists = true`、`valid = false` 和 issues，同时把 `configToml` 置空，避免手工污染文件中的明文 secret 被回传到客户端。
- `hcodeProvider/config/write`: 校验后写入 `CODEX_HOME/hcode/providers.toml`。如果配置无效，返回 issues 且不会落盘；不会写 `auth.json` 或 `.codex` auth/config。
- `hcodeProvider/recommend`: 根据任务类型和可选 `configToml` 返回 provider 推荐顺序；省略配置时使用内置模板。
- `thread/start` / `thread/resume` / `thread/fork`: 支持 `modelProvider = "hcode:<providerId>"`。app-server 会从 `CODEX_HOME/hcode/providers.toml` 读取对应 profile，临时注入 Codex `model_providers` runtime overlay，并把 `default_model` 作为未显式指定模型时的默认模型。

边界:

- app-server 不回显用户真实密钥值；`secret_ref` 通过本机加密 secrets 解析为运行时凭据。
- app-server 不读取任意 provider 配置文件路径；持久化只使用 `CODEX_HOME/hcode/providers.toml`。
- app-server 不写 `.codex` auth/config，也不写 `auth.json`。
- app-server 不触发 Codex/OpenAI 登录流程。
- request path 支持 `env_key`、`env:` 引用和 `secret::namespace::key` / `namespace/key` 形式的 `secret_ref`；明文 key 不写入 provider 配置。

## 验证状态

- `just test -p codex-hcode-provider`: 7/7 通过。
- `just test -p codex-hcode-cli`: provider 命令加入后 11/11 通过。
- `cargo check -p codex-hcode-provider -p codex-hcode-cli`: 通过。
- `just fix -p codex-hcode-provider`: 通过。
- `just fix -p codex-hcode-cli`: 通过。
- app-server v2 provider API 第一期只读能力已验证通过。
- app-server v2 provider 持久化 API 本轮新增，已通过针对性 JSON-RPC 测试和 schema 生成；统一 check/fix 结果见执行报告最新追加章节。
- app-server provider request path 本轮新增，目标覆盖 `modelProvider = "hcode:<providerId>"` 的 thread start/resume/fork runtime overlay；验证结果见执行报告最新追加章节。
- `just bazel-lock-update` 仍因本机缺少 `bazel` 失败，`MODULE.bazel.lock` 未更新。

## 正式接入路径

该模块的正式客户端接入面:

- HCode Desktop: 模型配置页面、任务模板默认模型选择。
- Secrets: 将 `secret_ref` 映射到本地或企业密钥系统。
- Secrets: 将 `secret_ref` 映射到本地或企业密钥系统后，再允许这些 profile 进入 Codex request path。
