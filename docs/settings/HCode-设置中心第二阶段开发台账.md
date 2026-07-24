# HCode 设置中心第二阶段开发台账

> 对应分支：`feat/settings-center-phase2`  
> 对应 Draft PR：`#28`  
> 基线分支：`main`  
> 更新日期：2026-07-24

## 1. 状态规则

状态只使用：`未开始`、`进行中`、`被阻塞`、`待验证`、`已完成`。

本阶段代码和模型测试已经提交，但 GitHub Actions Job 在任何 Step 执行前失败，未产生 typecheck、test 或 build 日志。因此所有已开发页面统一标记为 `待验证`，不能标记为 `已完成`。

## 2. 页面开发台账

| 页面 | 状态 | 已交付能力 | 真实接口 / 数据源 | 测试与验收 |
| --- | --- | --- | --- | --- |
| 插件 | 待验证 | 已安装、可更新、推荐、Marketplace 分类；搜索；详情；来源增删升级；安装前权限预览；安装、更新、卸载；管理员禁用和不可安装策略保护 | `plugin/list`、`plugin/read`、`plugin/install`、`plugin/uninstall`、`marketplace/add`、`marketplace/remove`、`marketplace/upgrade` | 已增加筛选、更新、权限、认证策略和安装策略模型测试；待执行 typecheck、test、build |
| Hooks | 待验证 | 项目 / 全局作用域；模板；编辑；启停；删除；安全路径校验；配置验证；Managed Policy 提示；Runtime 对照 | 文件系统 RPC、`config/value/write`、`hooks/list` | 已增加模板、搜索和状态统计模型测试；需验证 Windows / macOS / Linux 路径与脚本类型 |
| 机器人接入 | 待验证 | 飞书、微信、QQ 平台向导；Gateway；Pairing；Secret；Endpoint 校验；访问控制；连接状态；诊断；高级 TOML | `hcodeBot/config/read`、`hcodeBot/config/write`、`hcodeBot/status/read`、`hcodeBot/control`、Secret RPC | 已增加 Endpoint、连接完整度和访问控制模型测试；需验证真实平台凭据与本机网关 |
| Harmony 工具链 | 待验证 | Hvigor、OHPM、HDC、HiLog 健康检测；工作区上下文；项目分析；安全命令预览；风险与建议 | `hcodeTools/detect`、`hcodeTools/buildCommand`、`hcodeProject/analyze` | 已增加工具链健康模型测试；需在安装真实工具链的环境验证 |
| 文档索引 | 待验证 | 来源仓库、Source Commit、文档数量、真实搜索、匹配词、结果路径、索引生命周期能力边界 | `hcodeDocs/index/summary`、`hcodeDocs/search`、本地索引存储 | 已增加索引状态模型测试；Runtime 尚未提供更新、重建和清理 RPC |
| 数据治理 | 待验证 | 全量、任务、配置、Memory、诊断包导出；数据边界；网络缓存清理；深度 Renderer 清理 | Desktop Bridge `exportDataBundle`、`exportDiagnostics`、`clearDesktopCache`；Memory Runtime | 已增加导出可用性模型测试；Runtime 尚未提供统一存储占用、保留期限和全局删除 RPC |
| 遥测 | 待验证 | Runtime 总开关；错误、性能、用量分类；允许采集和永不采集边界；本地运行信号说明 | Desktop settings、`config/value/write` 的 `analytics` | 已增加分类统计模型测试；Runtime 尚未提供上传历史和事件明细 RPC |
| 更新 | 待验证 | Stable、Beta、Canary；HTTPS 清单；检查、下载、SHA-512 校验、安装流水线；升级检查点；发布说明 | Desktop Bridge `updateCheck`、`updateDownload`、`updateInstall`、`createUpgradeCheckpoint` | 已增加 URL、进度、阶段和文件大小模型测试；需验证真实签名构件和安装程序 |
| 许可证 | 待验证 | 插件、Apps、MCP、Runtime 组件清单；搜索筛选；版本与来源；JSON 导出；发布合规检查 | `plugin/list`、`app/list`、`mcpServerStatus/list`、Desktop Runtime | 已增加组件筛选和清单统计模型测试；Runtime 尚未提供许可证正文、NOTICE 或 SPDX RPC |
| 版本与诊断 | 待验证 | Desktop、app-server、Runtime 信息；完整性校验；诊断快照；诊断包；日志目录；Runtime 重启；能力数量 | Desktop Bridge `verifyRuntimeIntegrity`、`getDiagnosticSnapshot`、`exportDiagnostics`、`openPath`、`restartRuntime` | 已增加 Runtime 健康模型测试；需在打包 Runtime 环境验证 SHA-256、日志和重启 |

## 3. 安全边界

- Secret 真实值不进入 TOML、页面状态、日志或导出包；
- Hook 只能引用当前工作区内的 `js`、`mjs`、`cjs`、`ps1` 或 `sh` 普通文件；
- Hook 路径拒绝穿越段、变量展开、引号和 Shell 控制字符；
- 远程 Bot Endpoint 必须使用 HTTPS，本机 Loopback Endpoint 可使用 HTTP；
- 管理员禁用或安装策略为 `NOT_AVAILABLE` 的插件不能安装、更新或重新安装；
- 更新清单只允许 HTTPS，更新包安装前必须完成大小与 SHA-512 校验并创建升级检查点；
- 缺少专用 Runtime RPC 的能力必须明确显示为“待接入”，不能提供假按钮或估算数据。

## 4. 当前阻塞

2026-07-24，Draft PR `#28` 已连续触发两轮 GitHub Actions。`Validate migrated desktop client`、`blocking-ci` 和 `v8-canary` 均在任何 Step 产生前直接失败：

- Job 返回 `steps: none`；
- Job 日志下载返回 `BlobNotFound`；
- 发布工程中的后续 Preflight 与 Build Job 被跳过；
- 当前没有证据证明 typecheck、test 或 build 已实际执行。

该问题按 CI / Runner 基础设施阻塞记录，不将失败错误归因到代码，也不将代码标记为验证通过。

## 5. 恢复后必须执行

```bash
pnpm install --frozen-lockfile
pnpm --dir apps/hcode-desktop typecheck
pnpm --dir apps/hcode-desktop test
pnpm --dir apps/hcode-desktop desktop:build
```

验证完成后还必须执行：

1. 浅色与深色主题视觉检查；
2. 75%、100%、125%、150%、200% 缩放检查；
3. 680px、880px 和桌面宽屏响应式检查；
4. 键盘导航、Focus Ring 和屏幕阅读器标签检查；
5. Windows、macOS 和 Linux 路径行为检查；
6. 插件不可安装策略、Hook 路径穿越、Bot 非 HTTPS Endpoint、更新非 HTTPS 清单等安全回归；
7. 真实桌面桥接下的数据导出、缓存清理、更新安装、诊断导出和 Runtime 重启检查。

## 6. 合并门禁

以下条件全部满足后，页面状态才能从 `待验证` 改为 `已完成`：

- typecheck 通过；
- 单元测试通过；
- Renderer 与 Electron 构建通过；
- 不存在未解释的 CI 失败；
- 关键安全回归通过；
- 浅色、深色、缩放和窄窗口视觉验收通过；
- Draft PR 转为 Ready 前完成代码审查；
- 合并提交信息包含中文说明。
