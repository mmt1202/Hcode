# HCode Desktop Complete Prototype Coverage

Source of truth: `C:/Users/Administrator.DESKTOP-D0LGLNU/.codex/attachments/aec0014a-fe5c-4d92-833f-db4ec0ac5676/pasted-text.txt`.

Prototype entry: `docs/hcode-dev/visuals/hcode-desktop-complete-prototype.html`.

## Page Coverage

| # | Prototype page / state | Main coverage |
|---|---|---|
| 1 | 主工作台 | Codex-like task thread, transcript, tools, composer, right environment inspector, status bar |
| 2 | 工具与审批 | command execution, permission request, MCP approval, destructive action warning, approve/deny actions |
| 3 | Diff Review | file changes, inline/split diff, patch summary, apply/revert, pre-commit review |
| 4 | 全局搜索 | conversations, projects, tasks, files, docs, settings, tool calls, patch/diff, Skill/MCP/Plugin filters |
| 5 | 已安排任务 | scheduled jobs, automation, remote tasks, follow-ups, task audit, multi-agent queue |
| 6 | 项目首页 | recent/pinned projects, Harmony tags, migration source tags, workspace/git/CI/app-server status |
| 7 | 项目分析 | Harmony detector output, modules, pages, components, state/API/build/manifest/resources, risks, export/context actions |
| 8 | 构建诊断 | hvigor/ohpm/hdc/hilog, structured stdout/stderr, exit code, diagnostics, rerun, create repair task |
| 9 | OpenHarmony Docs | docs source, clone/index path, commit, doc count, sync/index/search, @docs injection |
| 10 | 迁移复刻 | Android/RN/Flutter/mini-program/Web detection, mapping, risks, skeleton and write approval |
| 11 | AppGallery | manifest, permission, icon/resource, package/version, signing, privacy, API/WebView/video risks |
| 12 | 视频与 WebView | video performance, WebView injection/lifecycle/permission/network/cert/hilog checks |
| 13 | 扩展中心 | MCP, Skills, Plugins, Apps tabs, server/plugin/skill status and actions |
| 14 | Memory / Knowledge | user/project/workspace/archive memories, suggestions, compiler, import/export, knowledge roots |
| 15 | 运行统计 | context, tokens, cache, cost, balance, source breakdown, read/changed files |
| 16 | 设置 - 模型与 Provider | hcode providers, task strategies, models, URLs, protocols, recommendation |
| 17 | 设置 - 密钥与安全 | env key, secret_ref, configured state, key source, clear/set, plaintext protection |
| 18 | 设置 - 权限与审批 | approval modes, auto review, permission profiles, fs/network/session/turn/MCP policies |
| 19 | 设置 - 沙箱与网络 | shell, sandbox, network access, roots, remote limits, proxy |
| 20 | 设置 - Git 与工作树 | branch, checkout, worktrees, cleanup, diff behavior, GitHub CLI, CI |
| 21 | 设置 - Harmony 工具链 | DevEco, hvigor, ohpm, hdc, hilog, PATH/version checks |
| 22 | 设置 - HCode Harmony | detector rules, docs source/index, diagnostics retention, ArkTS/WebView/video/AppGallery switches |
| 23 | 设置 - Bot / Hooks / 控制 | Bot pairing, allow lists, queue mode, hooks, browser and computer control |
| 24 | 归档 / 数据 / 更新 / 首次启动 | archived conversations, import/export, logs, telemetry, license, provider first run |

## Full Function Mapping

- 基础定位: desktop shell, app-server source labels, and explicit no-mock states.
- 主界面导航: persistent left rail includes new chat, search, scheduled, extensions, projects, conversations, settings, account/config entry.
- 项目管理: page 6 and right environment cards.
- 对话与 Agent 工作台: page 1 plus pages 2 and 3 for tool/diff/approval states.
- Composer: page 1 includes model/provider, effort, mode, approval, attachment, `/`, `@`, `$skill`, and Harmony quick actions.
- 右侧环境与 Inspector: page 1 inspector tabs cover environment, files, changes, tools, HCode, context, diagnostics, migration.
- 底部状态栏: persistent footer includes provider/model, approval, workspace/branch, token, cache, cost, app-server, background tasks, Bot, Harmony toolchain.
- 上下文与费用统计: page 15.
- 搜索: page 4.
- 已安排 / 自动化任务: page 5.
- Patch / Diff / Approval: pages 2 and 3.
- 构建日志与工具调用: page 8.
- HarmonyOS / OpenHarmony 项目识别: pages 6 and 7.
- 项目分析报告: page 7.
- ArkTS / ArkUI 错误诊断: pages 8 and 22.
- OpenHarmony 文档: pages 9 and 22.
- 迁移复刻: pages 10 and 22.
- AppGallery 上架检查: pages 11 and 22.
- 视频性能分析: page 12 and page 22.
- WebView 调试: page 12 and page 22.
- Skill / Knowledge: pages 13 and 14.
- MCP 服务: page 13.
- 插件: page 13.
- Memory / 知识记忆: page 14.
- 模型与供应商: page 16.
- 密钥与安全: page 17.
- 权限与审批: page 18.
- 沙箱与网络: page 19.
- Git 与工作树: page 20.
- 环境与 Harmony 工具链: page 21.
- HCode Harmony 设置: page 22.
- Hooks 和自动化: page 23.
- 浏览器和电脑操控: page 23.
- Bot 连接: page 23.
- 团队与商业化: pages 5, 16, 17, 19, 23, and 24 show remote tasks, enterprise gateway, enterprise secrets, network limits, team audit, and private deployment hooks.
- 归档、数据和更新: page 24.
- 设置中心分类建议: settings pages 16-23 plus page 24.
- 当前已有 / 能力缺口 API: pages mark existing APIs as real integration sources and missing HCode APIs as explicit capability gaps, not product placeholders.
