# HCode 自动任务板

## P0 项目基线

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P0-001 | 检查项目状态 | 完成 | `git status --short --branch` |
| P0-002 | 读取 `docs/需求文档` | 完成 | `local-docs-index.md` |
| P0-003 | 扫描 Reasonix | 完成 | `reasonix-feature-reference.md` |
| P0-004 | 输出 Codex 主链路文档 | 完成 | `codex-source-map.md` |
| P0-005 | 输出扩展点文档 | 完成 | `hcode-extension-points.md` |
| P0-006 | 建立过程文档目录 | 完成 | `docs/hcode-dev` |
| P0-007 | 运行基本检查 | 完成 | `hcode-execution-report.md` |

## P1 Harmony 项目识别

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P1-001 | 新增 hcode-harmony crate | 完成 | `codex-rs/hcode-harmony/Cargo.toml` |
| P1-002 | 实现 `ProjectType` | 完成 | `codex-rs/hcode-harmony/src/lib.rs` |
| P1-003 | 实现 `ProjectInfo` | 完成 | `codex-rs/hcode-harmony/src/lib.rs` |
| P1-004 | 实现 `ProjectDetector` | 完成 | `ProjectDetector::detect` |
| P1-005 | 添加 fixtures | 完成 | `codex-rs/hcode-harmony/tests/fixtures` |
| P1-006 | 添加 Windows 路径测试 | 完成 | `supports_windows_style_root_paths` |
| P1-007 | 输出项目分析报告设计 | 完成 | `ProjectReport`、`ModuleAnalysis`、`ProjectRisk` |
| P1-008 | 实现 Project Analyzer | 完成 | `codex-rs/hcode-harmony/src/analyzer.rs` |
| P1-009 | 添加 Analyzer fixtures 和测试 | 完成 | `analyzer_rich` fixture、`tests/analyzer.rs` |
| P1-010 | check/test | 完成 | `cargo check -p codex-hcode-harmony`、`just test -p codex-hcode-harmony` |
| P1-011 | 实现中文项目分析摘要渲染器 | 完成 | `ProjectReport::to_chinese_summary`、`codex-rs/hcode-harmony/src/renderer.rs` |
| P1-012 | 添加中文摘要稳定输出测试 | 完成 | rich/sparse/non-Harmony 3 个摘要测试，`just test -p codex-hcode-harmony` 16/16 通过 |

## P2 Harmony 工具链与诊断闭环

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P2-001 | 新增 hcode-tools crate | 完成 | `codex-rs/hcode-tools/Cargo.toml`、`BUILD.bazel` |
| P2-002 | 建立工具可用性检测模型 | 完成 | `HarmonyToolRegistry`、`ToolDetectionSummary`、3 个测试 |
| P2-003 | 命令请求模型 | 完成 | `HarmonyToolAction`、`ToolCommandRequest`、动作到命令参数映射 |
| P2-004 | 命令结果结构 | 完成 | `ToolCommandResult`、`ToolCommandStatus`、stdout/stderr/exit code |
| P2-005 | 构建日志 diagnostics 解析 | 完成 | `ToolDiagnosticKind`、ArkTS/hvigor config/ohpm/hdc/hilog/general failure 诊断测试，`just test -p codex-hcode-tools` 14/14 通过 |
| P2-006 | 工具专项诊断摘要 | 完成 | `ToolCommandResult::to_chinese_summary` 输出 severity/kind/location/message |
| P2-007 | 真实执行接入 Codex execpolicy / approval | 未开始 | 仍保留 `ToolExecutionAdapter` 边界，尚未接入 app-server/core exec |

## P2.5 本地可调用入口

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P2.5-001 | 新增 hcode-cli crate | 完成 | `codex-rs/hcode-cli/Cargo.toml`、`src/main.rs`、`src/lib.rs` |
| P2.5-002 | 串接 project detect/analyze | 完成 | `hcode project detect` -> `ProjectDetector::detect`，`hcode project analyze` -> `ProjectAnalyzer::analyze` |
| P2.5-003 | 串接 tools detect | 完成 | `hcode tools detect` -> `HarmonyToolRegistry::detect_from_paths` |
| P2.5-004 | 串接 diagnostics summarize | 完成 | `hcode diagnostics summarize` -> `ToolCommandResult::to_chinese_summary` |
| P2.5-005 | 串接 skills route-diagnostics/route-project | 完成 | `hcode skills route-diagnostics`、`hcode skills route-project` -> `HcodeSkillRouter` |
| P2.5-006 | 串接 migration detect/plan | 完成 | `hcode migration detect` -> `SourceProjectDetector::detect`，`hcode migration plan` -> `MigrationAnalyzer::analyze` |
| P2.5-007 | 串接 skills route-migration | 完成 | `hcode skills route-migration` -> `HcodeSkillRouter::route_migration_report` |
| P2.5-008 | CLI 模块统一验证 | 完成 | `just test -p codex-hcode-cli` 8/8 通过，`cargo check` 通过，`just fix -p codex-hcode-cli` 通过 |

## P3 Skill / Knowledge 基础入口

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P3-001 | 新增 HCode skills 目录 | 完成 | `skills/hcode/` 下 5 个 skill 骨架与 `agents/openai.yaml` |
| P3-002 | ArkTS Fix Skill | 完成 | `skills/hcode/hcode-arkts-fix/` |
| P3-003 | ArkUI State Skill | 完成 | `skills/hcode/hcode-arkui-state/` |
| P3-004 | WebView Debug Skill | 完成 | `skills/hcode/hcode-webview-debug/` |
| P3-005 | Video Performance Skill | 完成 | `skills/hcode/hcode-video-performance/` |
| P3-006 | 新增 HCode knowledge 目录 | 完成 | `knowledge/hcode/arkts`、`arkui`、`toolchain`、`debug`、`performance`、`migration` |
| P3-007 | 新增 hcode-skills crate | 完成 | `codex-rs/hcode-skills` |
| P3-008 | Skill/Knowledge 路由模型 | 完成 | `HcodeSkillRouter::route_diagnostics`、`route_project_report`、`route_migration_report` |
| P3-009 | Skills 结构验证 | 完成 | `quick_validate.py` 对 5 个 `skills/hcode/*` 均输出 `Skill is valid!` |

## P5 迁移复刻引擎

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P5-001 | 新增 hcode-migration crate | 完成 | `codex-rs/hcode-migration/Cargo.toml`、`src/lib.rs` |
| P5-002 | 源项目识别模型 | 完成 | `SourceStack`、`SourceFeature`、`SourceProjectInfo`、`SourceProjectDetector` |
| P5-003 | 迁移 IR 与风险模型 | 完成 | `MigrationMapping`、`MigrationTask`、`MigrationRisk`、`MigrationReport` |
| P5-004 | 页面/组件/路由/API/状态/资源映射 | 完成 | `MigrationAnalyzer::analyze`、`map_paths` |
| P5-005 | 中文迁移摘要与 CLI 入口 | 完成 | `SourceProjectInfo::to_chinese_summary`、`MigrationReport::to_chinese_summary`、`hcode migration detect/plan` |
| P5-006 | 迁移 skill / knowledge / 路由 | 完成 | `skills/hcode/hcode-migration`、`knowledge/hcode/migration`、`route_migration_report` |
| P5-007 | 迁移模块统一验证 | 完成 | `just test -p codex-hcode-migration` 4/4 通过，`just test -p codex-hcode-cli` 8/8 通过，`just test -p codex-hcode-skills` 4/4 通过 |

## P4 模型供应商配置入口

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P4-001 | 梳理无需 Codex 登录的 provider/key 边界 | 完成 | `docs/需求文档/15-模型与供应商配置设计.md`、`hcode-provider-notes.md` |
| P4-002 | 新增 hcode-provider crate | 完成 | `codex-rs/hcode-provider/Cargo.toml`、`src/config.rs`、`src/strategy.rs` |
| P4-003 | 明文 key 校验模型 | 完成 | `validate_provider_config`、`HcodeProviderValidationReport` |
| P4-004 | 任务到 provider 推荐模型 | 完成 | `HcodeProviderRecommender::recommend` |
| P4-005 | 转换到 Codex ModelProviderInfo 的边界 | 完成 | `HcodeProviderProfile::to_codex_model_provider_info` 强制 `requires_openai_auth = false` |
| P4-006 | CLI provider 命令 | 完成 | `hcode providers list-defaults/validate-config/recommend` |
| P4-007 | provider 模块统一验证 | 完成 | `just fmt` 通过，`just test -p codex-hcode-provider` 7/7 通过，`just test -p codex-hcode-cli` 11/11 通过，`cargo check -p codex-hcode-provider -p codex-hcode-cli` 通过，`just fix -p codex-hcode-provider`、`just fix -p codex-hcode-cli` 通过 |
| P4-008 | app-server v2 provider 只读 API | 完成 | `hcodeProvider/defaults/list`、`hcodeProvider/config/validate`、`hcodeProvider/recommend` |
| P4-009 | app-server API 文档与 JSON-RPC 测试 | 完成 | `codex-rs/app-server/README.md`、`tests/suite/v2/hcode_provider.rs`，`just test -p codex-app-server` 882/882 通过 |
| P4-010 | app-server v2 provider 持久化 API | 完成 | `hcodeProvider/config/read`、`hcodeProvider/config/write`，存储到 `CODEX_HOME/hcode/providers.toml` |
| P4-011 | provider 持久化安全回归测试 | 完成 | `read/write` 覆盖缺失文件、拒绝明文 key、不写 `auth.json`、污染文件不回显 secret |
| P4-012 | provider 接入 Codex request path | 完成 | `modelProvider = "hcode:<providerId>"` runtime overlay 覆盖 thread start/resume/fork；针对性测试 10/10 通过 |

## P6 OpenHarmony 官方文档源

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P6-001 | 确定官方文档接入策略 | 完成 | `openharmony-docs-source.md` |
| P6-002 | 不把完整 1GB docs 提交到主仓库 | 完成 | 采用外部 `https://gitee.com/openharmony/docs` + 轻量索引策略 |
| P6-003 | 新增 hcode-docs crate | 完成 | `codex-rs/hcode-docs/Cargo.toml`、`src/lib.rs` |
| P6-004 | 文档同步计划 | 完成 | `OpenHarmonyDocsSyncRequest`、`plan_openharmony_docs_sync` |
| P6-005 | Markdown 轻量索引 | 完成 | `index_openharmony_docs`、`openharmony-docs-index.json` |
| P6-006 | 过滤图片节点 | 完成 | `indexes_markdown_docs_without_image_content_and_links` |
| P6-007 | 本地索引搜索 | 完成 | `search_openharmony_docs`、`search_ranks_matching_docs_from_index` |
| P6-008 | CLI docs 命令 | 完成 | `hcode docs sync-openharmony/index-openharmony/search-openharmony` |
| P6-009 | P6 模块统一验证 | 完成 | `just fmt`、`just test -p codex-hcode-docs` 3/3 通过、`just test -p codex-hcode-cli` 13/13 通过、`cargo check -p codex-hcode-docs -p codex-hcode-cli` 通过、`just fix -p codex-hcode-docs` 和 `just fix -p codex-hcode-cli` 通过 |

## P7 OpenHarmony Docs app-server API

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P7-001 | app-server docs API 测试 | 完成 | `app-server/tests/suite/v2/hcode_docs.rs` |
| P7-002 | v2 协议类型 | 完成 | `HcodeDocsIndexSummary*`、`HcodeDocsSearch*` |
| P7-003 | JSON-RPC 方法声明 | 完成 | `hcodeDocs/index/summary`、`hcodeDocs/search` |
| P7-004 | app-server request processor | 完成 | `request_processors/hcode_docs_processor.rs` |
| P7-005 | schema fixture 更新 | 完成 | `just write-app-server-schema` 重试后通过 |
| P7-006 | P7 模块统一验证 | 完成 | `just fmt` 通过，`cargo check -p codex-app-server-protocol -p codex-app-server -p codex-hcode-docs` 通过，`just test -p codex-app-server-protocol` 251/251 通过，`just test -p codex-app-server` 884/884 通过，`just fix -p codex-app-server-protocol` 和 `just fix -p codex-app-server` 通过 |

## P8 HCode Workflow app-server API

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P8-001 | app-server workflow API 测试 | 完成 | `app-server/tests/suite/v2/hcode_workflow.rs` 覆盖项目分析、诊断摘要、迁移规划 |
| P8-002 | v2 协议类型 | 完成 | `HcodeProjectAnalyze*`、`HcodeDiagnosticsSummarize*`、`HcodeMigrationPlan*`、`HcodeTool*` |
| P8-003 | JSON-RPC 方法声明 | 完成 | `hcodeProject/analyze`、`hcodeDiagnostics/summarize`、`hcodeMigration/plan` |
| P8-004 | app-server request processor | 完成 | `request_processors/hcode_workflow_processor.rs` |
| P8-005 | schema fixture 更新 | 完成 | `just write-app-server-schema` 通过 |
| P8-006 | app-server API 文档 | 完成 | `codex-rs/app-server/README.md`、`hcode-workflow-notes.md` |
| P8-007 | P8 模块统一验证 | 完成 | `just fmt` 通过，`cargo check -p codex-app-server-protocol -p codex-app-server -p codex-hcode-harmony -p codex-hcode-tools -p codex-hcode-migration` 通过，`just test -p codex-app-server-protocol` 251/251 通过，`just test -p codex-app-server hcode_workflow` 3/3 通过，`just test -p codex-app-server` 887/887 通过（1 flaky retry、10 leaky、6 skipped），`just fix -p codex-app-server-protocol` 和 `just fix -p codex-app-server` 通过，`git diff --check` 退出码 0 |

## 下一轮建议

1. P4 下一轮: 设计 secrets 层，让 `secret_ref` 能解析为运行时凭据引用。
2. P2 第三轮: 接入真实 Harmony 工具执行器，但执行必须经 Codex execpolicy / approval。
3. P5 下一轮: 在 approval 边界内评估迁移 skeleton 生成和目标工程写入。
4. P3 下一轮: 用真实 hvigor/ohpm/hdc/hilog 日志样本扩展 diagnostics 与 Skill 路由。
5. P9 下一轮: 继续补齐 HCode Desktop 的 usage/cost 聚合、Bot gateway runtime、HCode secret value 安全写入和发行级打包验证；运行期已经切到真实 app-server session lifecycle。
6. 安装或配置 Bazel 后重新运行 `just bazel-lock-update`，同步 `MODULE.bazel.lock`；当前本机缺少 `bazel` 命令。

## P9 HCode Desktop Client

| ID | 任务 | 状态 | 证据 |
|---|---|---|---|
| P9-001 | 编写 Desktop 实现计划 | 完成 | `docs/superpowers/plans/2026-07-08-hcode-desktop-client.md` |
| P9-002 | 新增 Electron Desktop renderer workspace package | 完成 | `apps/hcode-desktop/package.json`、`pnpm-workspace.yaml`、root `hcode-desktop:*` scripts；React/Vite 仅作为 renderer 工程实现，不作为产品交付形态 |
| P9-003 | 同步 app-server TypeScript schema | 完成 | `scripts/sync-app-server-schema.mjs`、`apps/hcode-desktop/src/generated/app-server` |
| P9-004 | app-server JSON-RPC client 与 HCode workflow client | 完成 | `src/app-server/*`、`src/features/hcode/providerClient.ts` |
| P9-005 | Thread reducer、usage selectors、app-server thread mapping | 完成 | `src/features/threads/*`、`src/app-server/runtimeMapping.ts`；产品运行期不使用 seed thread |
| P9-006 | Composer `/`、`@`、`$` 光标触发解析 | 完成 | `src/features/composer/triggers.ts`、`triggers.test.ts` |
| P9-007 | Codex-like 主壳、transcript、右侧 inspector、底部状态栏 | 完成 | `src/features/layout/*`、`src/features/hcode/*` |
| P9-008 | 完整设置中心和高优先级设置页 | 完成 | `src/features/settings/*`、models/secrets/memory/MCP/plugins/skills/Bot pages |
| P9-009 | P9 前端统一验证 | 完成 | `pnpm --filter @hcode/desktop typecheck`、`test`、`build` 均通过 |
| P9-010 | 切到真实 app-server session lifecycle | 完成 | Electron 启动 `hcode app-server`；renderer 通过 WebSocket 消费 `thread/list`、`thread/read`、`thread/start`、`turn/start`、`turn/steer` 和实时通知 |
| P9-011 | 扩展设置中心真实 RPC 操作 | 进行中 | 已接 `hcodeProvider/recommend`、`hcodeSecrets/write`、`hcodeTools/detect`、`hcodeTools/buildCommand`、`hcodeMigration/generate`、`plugin/read/install/uninstall`、`skills/config/write`、`skills/extraRoots/set`、`mcpServer/oauth/login`、`mcpServer/resource/read`、`mcpServer/tool/call`、`config/mcpServer/reload` |
| P9-012 | HCode secret value 安全写入 / Bot runtime / usage 聚合等后端补齐 | 未开始 | 当前后端 `hcodeSecrets/write` 只保存 env var 引用；usage/cost 聚合和 Bot gateway runtime 仍需真实 API，不在 UI 中伪造 |
