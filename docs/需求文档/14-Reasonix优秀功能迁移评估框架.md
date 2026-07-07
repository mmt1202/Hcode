# Reasonix 优秀功能迁移评估框架


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## 1. 迁移原则

Reasonix 是补充功能参考，不是底层架构来源。任何功能迁移前，必须先回答：

1. Codex 是否已有类似功能；
2. Reasonix 的体验是否明显更好；
3. 该功能是否对 HCode 的 HarmonyOS 垂直开发有价值；
4. 是否能用 Codex app-server / protocol / skills / tools 实现；
5. 是否会引入第二套 Agent Core；
6. 是否影响安全、审批、patch、sandbox。

## 2. 评估表模板

| 字段 | 说明 |
|---|---|
| 功能名称 | Reasonix 中的具体功能 |
| 使用场景 | 用户为什么需要 |
| Codex 现状 | Codex 是否已有 |
| 体验差异 | Reasonix 好在哪里 |
| HCode 价值 | 对 HarmonyOS 有何价值 |
| 技术落点 | app-server / desktop / skill / tool / model config |
| 风险 | 架构、安全、维护、授权风险 |
| 结论 | 采纳 / 暂缓 / 不采纳 / 仅参考 |

## 3. 第一批候选功能

| 功能 | 初步结论 | 说明 |
|---|---|---|
| 多模型配置体验 | 采纳评估 | HCode 用户会接中转、DeepSeek、本地模型 |
| 任务历史面板 | 采纳评估 | 桌面端需要任务管理 |
| Planner / Executor 展示 | 采纳评估 | 有助于解释 Agent 行为 |
| Bot / IM 入口 | P6 评估 | 企业团队和远程任务有价值 |
| 插件管理体验 | P4/P6 评估 | 对 Skill/MCP 管理有帮助 |
| 审批交互 | 采纳评估 | 但不能绕过 Codex approval |

## 4. 迁移方式

Reasonix 功能进入 HCode 时，只迁移产品体验和交互思想，不迁移内核架构。实现方式优先级：

1. HCode Studio UI；
2. Codex app-server protocol 扩展；
3. HCode Skill；
4. HCode Tool；
5. HCode config；
6. 必要时才改 Codex core。
