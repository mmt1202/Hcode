# HCode 桌面端产品设计


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## 1. 产品目标

HCode Studio 是一个 Codex Desktop-like 的桌面端 AI 开发工作台，面向 HarmonyOS 开发和迁移任务。它不是普通聊天窗口，而是任务、项目、工具、诊断、diff、审批、报告的统一工作台。

## 2. 信息架构

```text
HCode Studio
├── 项目工作区
├── 任务会话
├── Agent 执行时间线
├── Plan / Step 面板
├── Tool Call 面板
├── Diff / Approval 面板
├── Harmony Diagnostics 面板
├── Build / Device / Log 面板
├── Migration Report 面板
├── Skill / Knowledge 管理
├── Model / Provider 设置
├── Reasonix 功能迁移实验区
└── 设置 / 账号 / 授权
```

## 3. 核心页面

### 项目首页

- 最近项目；
- 项目类型标识；
- HarmonyOS 健康评分；
- 最近任务；
- 构建状态；
- 诊断入口。

### 任务页

- 用户需求；
- Agent plan；
- 执行步骤；
- 工具调用；
- 文件变更；
- 验证结果；
- 报告导出。

### Harmony 面板

- 模块树；
- 页面树；
- 组件树；
- 配置文件；
- 依赖；
- 错误列表；
- 推荐修复。

### Diff / Approval 面板

- 文件列表；
- 行级 diff；
- 风险提示；
- 接受 / 拒绝 / 局部接受；
- 验证命令。

## 4. 桌面端技术边界

桌面端不直接：

- 调用模型；
- 执行 shell；
- 修改文件；
- 绕过审批；
- 管理状态库底层。

桌面端通过 Codex app-server / protocol 接入。

## 5. Reasonix 可参考体验

- 任务历史；
- 多模型配置；
- Bot 入口；
- Planner / Executor 展示；
- 审批流细节；
- 插件管理。

但实现必须回到 Codex app-server / protocol / skills / tools 架构。
