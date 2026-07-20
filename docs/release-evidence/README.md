# HCode 发行质量证据

本目录保存可审计的发行证据，不保存 token、用户数据、完整日志或安装包。每次候选发行创建一个时间戳目录，并保留 `quality-report.json`、`quality-report.md` 和必要的已脱敏命令日志。

## 生成

在仓库根目录运行：

```powershell
pwsh -File scripts/hcode-quality/hcode-quality.ps1 -Mode plan
pwsh -File scripts/hcode-quality/hcode-quality.ps1 -Mode run
pwsh -File scripts/hcode-quality/hcode-quality.ps1 -Mode run -IncludeFullRustRegression
```

`plan` 只生成明确标记为 `not-run` 的证据；它从不声称任何检查已经通过。`run` 才会执行 typecheck、Desktop 测试、生产构建、针对性 Rust 测试和构建体积检查。完整 Rust 回归是发布负责人的显式选择。

## 需求映射

| 需求 | 可审计资产 |
|---|---|
| REL-017/018/019 | 统一脚本的 typecheck、Vitest、Vite 生产构建及体积报告 |
| REL-020/021 | 针对性 HCode/app-server Rust 测试；显式选择的 `just test` 完整回归 |
| REL-022、NFR-003/004 | `security` 静态审计、人工安全边界清单 |
| REL-023、NFR-002 | 性能基准清单、阈值配置和真实运行记录 |
| REL-024、NFR-012 | 第三方/品牌来源清单和 NOTICE 审阅 |
| REL-025、NFR-009 | 发布通道、跨平台矩阵和回滚演练记录 |
| NFR-005 | 可访问性人工验收及 Desktop 自动化测试证据 |
| NFR-010 | 数据上限清单和源代码定位审阅 |

所有人工项必须填写 `release-checklist.md`；空白、`not-run`、异常或超过阈值均阻止稳定通道发布，除非发布负责人在同一候选目录写下带日期的例外说明。
