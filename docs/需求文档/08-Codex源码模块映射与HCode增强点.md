# Codex 源码模块映射与 HCode 增强点


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## 1. P0 必须先分析的模块

| Codex 模块 | 职责 | HCode 关注点 |
|---|---|---|
| `codex-rs/cli` | CLI 入口、命令解析 | HCode 启动、doctor、app-server 入口 |
| `codex-rs/tui` | 终端交互界面 | HCode CLI/TUI 的状态展示 |
| `codex-rs/core` | Agent 核心调度 | 上下文注入、工具调用、任务生命周期 |
| `codex-rs/core-api` | core 对外 API | 桌面端和 app-server 的调用边界 |
| `codex-rs/protocol` | 消息协议、提示词、事件 | HarmonyContext / Report 的协议表达 |
| `codex-rs/model-provider` | 模型供应商 | OpenAI 与兼容供应商配置 |
| `codex-rs/models-manager` | 模型管理 | 模型选择、默认模型、任务模式映射 |
| `codex-rs/exec` | 命令执行 | hvigor/hdc/ohpm/hilog 的执行底座 |
| `codex-rs/shell-command` | shell 命令表示 | Windows PowerShell/CMD 命令展示优化 |
| `codex-rs/execpolicy` | 执行策略 | 高风险 Harmony 命令审批 |
| `codex-rs/sandboxing` | 沙箱 | 本地文件与命令安全 |
| `codex-rs/apply-patch` | 应用 patch | ArkTS 修复改动落地 |
| `codex-rs/patch` | diff / patch 表达 | 桌面端 diff 面板 |
| `codex-rs/file-system` | 文件系统抽象 | 项目扫描与文件读取 |
| `codex-rs/git-utils` | Git 相关工具 | 变更范围、回滚、验收 |
| `codex-rs/skills` | Skill 加载 | HCode Harmony Skills |
| `codex-rs/core-skills` | 内置 Skill | 是否加入 HCode 内置 Skill |
| `codex-rs/memories` | 记忆 | 项目级偏好、用户习惯 |
| `codex-rs/app-server` | 富客户端接口 | HCode Studio 通信入口 |
| `codex-rs/app-server-protocol` | app-server 协议 | 桌面端事件、报告、Skill 列表 |

## 2. 第一阶段不要直接深改的模块

- core 主循环；
- protocol 基础消息结构；
- patch 应用逻辑；
- approval 安全逻辑；
- model-provider 核心实现；
- sandbox / execpolicy 底层策略。

这些模块可以阅读和扩展，但不能在未写设计说明和测试之前直接改。

## 3. HCode 增强点映射

| HCode 能力 | 优先接入点 | 说明 |
|---|---|---|
| Harmony Project Detector | `hcode-harmony` + context injector | 先独立实现，再注入任务上下文 |
| Harmony Toolchain | `exec` / tool registration | 不重写 shell，只包装命令 |
| ArkTS Skill | `skills` / `core-skills` | 以 Skill 文件和样例方式加入 |
| Harmony Knowledge | `knowledge/hcode/harmony` | 任务时按类型加载 |
| Diagnostics Report | `hcode-core` report schema + app-server events | CLI 和 Desktop 都能展示 |
| HCode Studio | `app-server` / `app-server-protocol` | 不直接绕过 Codex |
| MigrationIR | `hcode-migration` | 独立模块，逐步接入 |

## 4. 需要源码分析确认的问题

P0 必须让 Codex 对以下问题输出源码级答案：

1. CLI 启动入口具体文件和函数；
2. 用户输入进入 core 的调用链；
3. context 构建位置；
4. tool 注册和调用位置；
5. skills 加载机制；
6. app-server v2 协议事件结构；
7. approval 触发位置；
8. patch 生成和应用路径；
9. model-provider 选择逻辑；
10. CODEX_HOME / 状态库位置配置方式。
