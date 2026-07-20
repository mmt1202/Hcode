# 第三方、许可证与品牌来源（REL-024 / NFR-012）

| 来源/资产 | 许可证或权利状态 | 使用范围 | 证据/审阅状态 |
|---|---|---|---|
| OpenAI Codex | Apache-2.0；根 `LICENSE` | 本仓库基础代码 | 根 `LICENSE` 已存在；每次发行审阅 NOTICE |
| Ratatui | MIT；根 `NOTICE` 已列出 | 间接/派生 Rust 代码 | 根 `NOTICE` 已列出 |
| Reasonix | 文档记录为 MIT，但仅作参考 | 产品/交互参考，不复制源码 | `docs/hcode-dev/reasonix-feature-reference.md`；发行前再次确认无源码复制 |
| AionUi（如有迁入） | Apache-2.0，需保留 NOTICE/归属 | 仅实际迁入的文件 | 未在本资产中确认具体迁入清单；未补齐前不得声明合规完成 |
| HCode 名称、图标、`hcode-mark.png` | 项目自有或经授权待确认 | Desktop 品牌 | 发布负责人确认权利链和商标策略 |

依赖许可证清单需由目标平台打包步骤或批准的 SBOM 工具生成，并随候选制品归档；本文件不伪造依赖许可证扫描结果。
