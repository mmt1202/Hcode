# Codex 与 Reasonix 参考边界

## Codex 的角色

Codex 是 HCode 的源码底座和主参考。

HCode 要保留 Codex 的：

- CLI / TUI。
- Agent Core。
- protocol。
- app-server / app-server-protocol。
- patch / apply-patch / approval。
- exec / shell / sandbox / execpolicy。
- model-provider / models-manager。
- skills / core-skills。
- memories。
- MCP。
- 本地 coding agent 工作流。

HCode 的增强应基于 Codex 主链路，以最小侵入方式加入 HarmonyOS 垂直能力。

## Reasonix 的角色

Reasonix 是补充功能参考，不是源码底座。

Reasonix 可用于参考：

- 桌面端工作台信息架构。
- 多模型配置体验。
- 任务组织方式。
- 插件、MCP、Skill 管理体验。
- 远程任务和团队协作体验。
- Agent 执行过程展示方式。
- 用户引导和配置流程。

Reasonix 不用于：

- 替代 Codex Agent Core。
- 替代 Codex patch / approval / exec / model-provider。
- 引入 Go Core 主路线。
- 直接复制源码进入 HCode 主链路。
- 在许可证未确认前做代码迁移。

## 功能参考原则

对 Reasonix 的每一个功能，需要判断：

1. Codex 是否已有类似能力。
2. HCode 是否真的需要。
3. 是否适合迁移成 HCode Desktop 功能。
4. 是否适合迁移成 Skill / Tool / Knowledge。
5. 是否存在许可证风险。
6. 是否会引入第二套内核。

只有满足以下条件才进入迁移候选：

- 不破坏 Codex 主链路。
- 不引入第二套 Agent Core。
- 不复制受限源码。
- 能增强 HCode 的 HarmonyOS 垂直工作流。
