# HCode 发布候选清单

> 复制到 `docs/release-evidence/YYYYMMDD-HHMMSS/` 后填写。未经执行的项目必须填 `未运行`，不得标记通过。

## REL-017 至 REL-021：构建与回归

- [ ] REL-017：typecheck 已在候选提交执行；附 `quality-report.json`。
- [ ] REL-018：Desktop 关键 UI、状态与映射测试已执行；附失败项/已知例外。
- [ ] REL-019：Vite production build 已执行；最大资源不超过 `quality-thresholds.json` 限制。
- [ ] REL-020：HCode crates、app-server、protocol 针对性测试已执行。
- [ ] REL-021：完整 `just test` 已执行，或明确记录未运行原因、风险与批准人。

## REL-022、NFR-003、NFR-004：安全与隐私边界

- [ ] 执行 `pwsh -File scripts/hcode-quality/hcode-quality.ps1 -Mode security`，所有 `high` 发现均为零。
- [ ] 逐项审阅 `review` 发现：命令执行受 approval/execpolicy 约束、文件路径经过边界验证、深链接和 `.hcode` 输入不会注入命令。
- [ ] 未在证据、日志、安装包或提交中包含 API key、token、认证配置、用户隐私文件。
- [ ] 网络端点、遥测字段、保留期限和删除入口已记录；未知或未实现项标记为阻塞。

## REL-023、NFR-002：性能基准

- [ ] 记录目标 OS、CPU、内存、磁盘、构建 SHA、应用版本、运行次数和冷热启动定义。
- [ ] 冷/热启动各 10 次，记录 p50/p95；阈值参见 `quality-thresholds.json`。
- [ ] 在 10,000 条时间线、10,000 文件搜索语料、4,000 行 Diff、50,000 条索引规模下，记录交互延迟和峰值内存。
- [ ] 所有超标值附复现步骤、回归比较和稳定通道决定；未测即为未通过。

## REL-024、NFR-012：许可证、NOTICE 与品牌

- [ ] 根目录 `LICENSE` 与 `NOTICE` 已审阅；新增依赖/迁入代码的许可证和归属已追加或确认无需追加。
- [ ] `third-party-and-brand-sources.md` 的每一项都有来源、许可证、使用范围和审阅结果。
- [ ] Reasonix 仅为产品参考，未复制其源码；迁入来源的适用 NOTICE/归属已保留。

## REL-025、NFR-009：通道、回滚和平台

- [ ] 版本号、候选 SHA、发行说明与制品 SHA-256 已填写。
- [ ] 选择 `canary`、`beta` 或 `stable` 通道，并满足 `release-channels-and-rollback.md` 的晋级条件。
- [ ] Windows x64、Windows arm64、macOS x64、macOS arm64、Linux x64、Linux arm64 的构建/安装/启动状态逐项记录；未运行明确标注。
- [ ] 回滚演练：从候选版本回到上一稳定版本，验证用户数据保留、启动和 runtime 兼容性。

## NFR-005、NFR-010：可访问性与数据有界

- [ ] 键盘导航、可见焦点、语义标签、200% 缩放和对比度完成手工验收；问题与豁免记录在候选目录。
- [ ] `data-limits.md` 列出的上限仍在源代码中可定位；任何无硬上限的数据通道均阻止稳定发布。

发布负责人：`未填写`  
日期（UTC）：`未填写`  
最终决定：`未填写`
