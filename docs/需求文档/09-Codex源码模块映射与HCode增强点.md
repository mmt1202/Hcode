# Codex 源码模块映射与 HCode 增强点

## 需要 Codex 自动确认的模块

Codex 执行时应读取真实源码，并在 `docs/hcode-dev/codex-source-map.md` 中记录。

## 初始映射

| Codex 模块 | HCode 作用 | 第一阶段处理 |
|---|---|---|
| `codex-rs/cli` | CLI 启动入口 | 只分析，不深改 |
| `codex-rs/tui` | 终端交互 | 只分析 |
| `codex-rs/core` | Agent 核心执行 | 第一阶段不深改 |
| `codex-rs/protocol` | 事件与消息协议 | 只分析 |
| `codex-rs/app-server` | 桌面端后端入口 | P4 接入 |
| `codex-rs/app-server-protocol` | 桌面端通信协议 | P4 接入 |
| `codex-rs/exec` | 命令执行 | P2 封装 Harmony 工具链 |
| `codex-rs/shell-command` | shell 命令 | P2 复用 |
| `codex-rs/execpolicy` | 执行策略 | P2 遵守，不绕过 |
| `codex-rs/sandboxing` | 沙箱 | P2 遵守，不绕过 |
| `codex-rs/patch` | patch 生成/处理 | P3/P4 复用 |
| `codex-rs/apply-patch` | 应用修改 | 复用 |
| `codex-rs/model-provider` | 模型供应商 | 不重写 |
| `codex-rs/skills` | 技能系统 | P3 增加 HCode skills |
| `codex-rs/memories` | 记忆/上下文 | P3/P4 研究接入 |
| `codex-rs/mcp-server` | MCP | P4/P6 研究接入 |

## HCode 第一批新增点

- `codex-rs/hcode-harmony`：项目识别。
- `docs/hcode-dev`：过程文档。
- `knowledge/hcode`：后续知识库。
- `skills/hcode`：后续技能。

## 禁止第一阶段直接做的事

- 直接重写 core。
- 直接重写 protocol。
- 直接重写 patch。
- 直接重写 exec。
- 直接重写 model-provider。
- 直接复制 Reasonix 架构。
