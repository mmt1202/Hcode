# Codex 与 Reasonix 参考边界


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## 1. 最终关系

```text
Codex = 源码底座 + 主功能参考 + 主桌面体验参考
Reasonix = 补充功能参考 + 产品体验参考 + 可迁移功能来源
HarmonyOS = HCode 的垂直差异化领域
```

## 2. Codex 的角色

Codex 是 HCode 的主底座，HCode 直接基于 `openai/codex` 全量源码二次开发。Codex 中已有的通用 AI Coding Agent 能力不重写，包括：

- CLI / TUI
- Agent Core
- Protocol
- App Server / App Server Protocol
- Patch / Apply Patch
- Approval
- Exec / Shell / Sandbox / Exec Policy
- Model Provider / Models Manager
- Skills / Core Skills
- Memories
- File System / Git Utils
- MCP 相关能力

## 3. Reasonix 的角色

Reasonix 不是底层内核，不直接迁移它的架构，不引入 Go Core 双路线。Reasonix 只用于观察和吸收产品功能，例如：

- 多模型配置体验
- 任务历史面板
- Planner / Executor 展示方式
- Bot / IM 入口
- 远程任务触发
- 团队协作入口
- 插件 / MCP 管理体验
- 审批流交互细节

任何 Reasonix 功能要进入 HCode，都必须满足：

1. Codex 没有或体验明显不足；
2. 对 HCode 的 HarmonyOS 垂直能力有实际价值；
3. 能迁移成 Codex app-server / protocol / skills / tools 的架构风格；
4. 不引入第二套 Agent Core；
5. 不绕过 Codex 的 patch、approval、sandbox、安全边界。

## 4. 禁止事项

| 禁止项 | 原因 |
|---|---|
| 把 Reasonix 作为主内核 | 会形成双核心，后续维护困难 |
| 复制 Reasonix 架构 | 和 Codex 主路线冲突 |
| 用 Reasonix 替代 Codex app-server | 会破坏 HCode 的主参考路线 |
| 为了迁移某功能重写 Codex patch | 破坏安全与审批链路 |
| 为了快而绕过 execpolicy | 造成不可控风险 |

## 5. 评估方式

Reasonix 功能进入 HCode 之前必须先进入 `14-Reasonix优秀功能迁移评估框架.md` 的评估表，结论只能是：

- 采纳并迁移；
- 暂缓观察；
- 不采纳；
- 仅做交互参考。
