# 数据有界审阅（NFR-010）

此清单只记录当前可见的硬上限及其源代码定位；它不是“全部数据均有界”的证明。新增数据通道必须在发布前补充这一表。

| 数据 | 当前上限 | 定位 | 发布审阅要求 |
|---|---:|---|---|
| Bot 请求体 | 1 MiB | `apps/hcode-desktop/electron/botGatewayServer.ts:12` | 超限请求失败且不写入队列 |
| Bot 消息/回复队列 | 各 500 | `apps/hcode-desktop/electron/botGatewayServer.ts:13-26` | 验证重启后仍截断 |
| 命令显示数量/输出 | 100 / 100,000 chars | `src/features/inspector/CommandInspector.tsx:7-23` | 记录长任务内存结果 |
| 文件列表/预览 | 500 / 20,000 chars | `src/features/inspector/FilesInspector.tsx:7-93` | 验证截断提示 |
| 统一 Diff | 4,000 行 | `src/features/inspector/unifiedDiff.ts:34-70` | 验证超限不会冻结 UI |
| 生命周期命令输出 | 40,000 chars | `src/features/hcode/useHcodeLifecycle.ts:44` | 验证敏感信息不进入证据 |
| 自动化/文件打开内容 | 64 KiB | `apps/hcode-desktop/electron/main.ts:644` | 验证异常编码与超大文件路径 |

尚需人工确认：上下文、事件、日志、缓存和索引的持久层上限。若未能确认，稳定通道不得发布。
