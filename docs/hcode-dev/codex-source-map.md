# Codex 源码模块映射

本文件记录当前 HCode 项目中 Codex 主链路的真实源码入口，作为最小侵入改造和桌面客户端对接的边界。

## CLI / TUI

- `D:\Hcode\codex-rs\cli\src\main.rs`: CLI 总入口，包含登录、TUI、exec、app-server daemon、cloud task 等命令分发。
- `D:\Hcode\codex-rs\cli\src\lib.rs`: CLI 辅助逻辑。
- `D:\Hcode\codex-rs\tui\src\main.rs`: TUI 可执行入口。
- `D:\Hcode\codex-rs\tui\src\lib.rs`: TUI crate API。

## Agent Core

- `D:\Hcode\codex-rs\core\src\lib.rs`: `codex-core` 根模块，聚合 agent、session、context、exec、MCP、skills 等核心能力。
- `D:\Hcode\codex-rs\core\src\thread_manager.rs`: thread 管理入口。
- `D:\Hcode\codex-rs\core\src\codex_thread.rs`: Codex thread 生命周期。
- `D:\Hcode\codex-rs\core\src\client.rs`: core client 侧逻辑。
- `D:\Hcode\codex-rs\core\src\codex_delegate.rs`: core 代理/回调相关逻辑。

## Protocol

- `D:\Hcode\codex-rs\protocol\src\protocol.rs`: Codex session SQ/EQ 协议、用户输入、事件和权限请求等类型。
- `D:\Hcode\codex-rs\protocol\src\items.rs`: thread/item 表达。
- `D:\Hcode\codex-rs\protocol\src\lib.rs`: protocol crate API。

## app-server / Desktop 后端

- `D:\Hcode\codex-rs\app-server\src\main.rs`: app-server 可执行入口，包含 transport、session source、auth 参数。
- `D:\Hcode\codex-rs\app-server\src\lib.rs`: app-server runtime API。
- `D:\Hcode\codex-rs\app-server-protocol\src\lib.rs`: app-server JSON-RPC 协议 crate。
- `D:\Hcode\codex-rs\app-server-client\src\lib.rs`: app-server client。

## exec / shell / sandbox

- `D:\Hcode\codex-rs\exec\src\lib.rs`: Codex exec 模式，复用 app-server client 和 thread API。
- `D:\Hcode\codex-rs\shell-command\src\lib.rs`: shell command 支撑 crate。
- `D:\Hcode\codex-rs\execpolicy\src\lib.rs`: exec policy crate。
- `D:\Hcode\codex-rs\sandboxing\src\lib.rs`: sandboxing crate。

## patch / apply-patch

- `D:\Hcode\codex-rs\apply-patch\src\main.rs`: apply-patch 可执行入口。
- `D:\Hcode\codex-rs\apply-patch\src\lib.rs`: apply-patch crate API。
- `D:\Hcode\codex-rs\core\src\apply_patch.rs`: core 内部 patch 相关逻辑。
- `D:\Hcode\codex-rs\core\src\tools\handlers\apply_patch.rs`: tool handler 侧 apply_patch。

## model-provider / model 管理

- `D:\Hcode\codex-rs\model-provider\src\lib.rs`: model-provider crate API，导出 `ModelProvider` 和 provider auth。
- `D:\Hcode\codex-rs\models-manager\src\lib.rs`: 模型管理能力。
- `D:\Hcode\codex-rs\model-provider-info\src\lib.rs`: 模型供应商信息。

## Skills / Memories / MCP

- `D:\Hcode\codex-rs\skills\src\lib.rs`: skills crate。
- `D:\Hcode\codex-rs\core-skills\src\lib.rs`: core skills。
- `D:\Hcode\codex-rs\core\src\mcp`: core 内部 MCP 管理模块。
- `D:\Hcode\codex-rs\codex-mcp\src\lib.rs`: MCP 连接、catalog、auth、resource API。
- `D:\Hcode\codex-rs\mcp-server\src\main.rs`: Codex MCP server 入口。
- `D:\Hcode\codex-rs\memories\read\src\lib.rs`: memories read。
- `D:\Hcode\codex-rs\memories\write\src\lib.rs`: memories write。

## HCode 已落地新增模块

- `D:\Hcode\codex-rs\hcode-harmony`: HarmonyOS/OpenHarmony 项目识别与分析。
- `D:\Hcode\codex-rs\hcode-tools`: Harmony 工具链检测、命令模型和诊断摘要。
- `D:\Hcode\codex-rs\hcode-cli`: `hcode` CLI 入口。
- `D:\Hcode\codex-rs\hcode-skills`: HCode skill/knowledge 路由。
- `D:\Hcode\codex-rs\hcode-migration`: 迁移复刻 IR、规划和骨架生成。
- `D:\Hcode\codex-rs\hcode-provider`: HCode provider 配置、默认模板、推荐和安全校验。
- `D:\Hcode\codex-rs\hcode-docs`: OpenHarmony docs 外部同步、索引和搜索。
- `D:\Hcode\apps\hcode-desktop`: HCode 桌面客户端 renderer 与 app-server runtime 接入。

## 主链路改造边界

HCode 复用 Codex Agent Core、exec、approval、patch、sandbox、MCP 和 skills 能力。新增能力优先放在 HCode 专属 crate、app-server v2 API、desktop runtime client 和 settings/workspace 页面中。

除非为了接入 `modelProvider: "hcode:<providerId>"`、HCode settings/secrets/bot/docs/workflow API 或桌面端真实 runtime 所必需，不深改 `codex-rs/core`、`codex-rs/protocol`、`codex-rs/apply-patch`、`codex-rs/exec`、`codex-rs/model-provider` 主流程。
