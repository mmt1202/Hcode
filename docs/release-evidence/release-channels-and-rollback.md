# 发布通道、跨平台兼容与回滚（REL-025 / NFR-009）

## 通道

| 通道 | 受众 | 晋级条件 | 回退触发 |
|---|---|---|---|
| canary | 内部验证 | typecheck、针对性测试、生产构建和安全审计均有候选证据 | 启动失败、数据损坏、安全高危发现 |
| beta | 受控外部测试 | canary 连续 48 小时无阻断问题；目标平台安装/启动记录齐全 | P0/P1 缺陷、升级失败、性能显著回退 |
| stable | 全量用户 | beta 连续 7 天无阻断问题；完整回归或书面例外；合规、性能、可访问性清单完成 | 任一 P0、安全事件、数据兼容性问题 |

禁止把本地历史安装包或未签名制品当作发布成功证据。

## 回滚程序

1. 停止当前通道的分发和自动更新，不删除证据。
2. 标记受影响版本、制品 SHA-256、平台和触发条件。
3. 将通道指向上一稳定制品；保留当前用户数据目录，不执行静默删除。
4. 在每个受影响平台验证：旧版启动、既有工作区可打开、runtime 可用、协议/文件关联未损坏。
5. 记录回滚开始/完成时间、负责人、受影响范围和后续修复候选 SHA。

## 平台矩阵

| 平台 | 构建命令 | 最低验收 |
|---|---|---|
| Windows x64 | `pnpm hcode-desktop:desktop:dist:win:x64` | 安装、启动、卸载后用户数据保留 |
| Windows arm64 | `pnpm hcode-desktop:desktop:dist:win:arm64` | 安装、启动、协议/文件关联 |
| macOS x64 | `pnpm hcode-desktop:desktop:dist:mac:x64` | 签名/启动/卸载手工记录 |
| macOS arm64 | `pnpm hcode-desktop:desktop:dist:mac:arm64` | 签名/启动/卸载手工记录 |
| Linux x64 | `pnpm hcode-desktop:desktop:dist:linux:x64` | AppImage/deb/rpm 至少一个安装启动 |
| Linux arm64 | `pnpm hcode-desktop:desktop:dist:linux:arm64` | 目标机安装启动记录 |

跨平台命令不得在非目标主机上被误报为验证通过；交叉构建只证明制品生成，不替代目标机验证。
