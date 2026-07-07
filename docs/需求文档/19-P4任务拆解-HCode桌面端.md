# P4 任务拆解：HCode Studio 桌面端


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## P4 目标

打造 Codex Desktop-like 的 HCode Studio 桌面端，并加入 HarmonyOS 专业面板、任务历史、工具调用、diff / approval、诊断报告、Skill 管理等功能。

## P4 任务清单

| ID | 任务 | 描述 | 依赖 | 验收 |
|---|---|---|---|---|
| HCODE-P4-001 | 确定桌面端技术栈 | Electron/Tauri/其他方案评估 | P0-P3 | 决策文档通过 |
| HCODE-P4-002 | 创建 apps/hcode-studio | 桌面端工程骨架 | P4-001 | 工程可启动 |
| HCODE-P4-003 | app-server 连接 spike | 连接 Codex app-server | P4-002 | 能获取基础状态 |
| HCODE-P4-004 | 项目工作区页面 | 最近项目/打开项目 | P4-002 | 可添加项目 |
| HCODE-P4-005 | 任务会话页面 | 展示会话和消息 | P4-003 | 可发送任务 |
| HCODE-P4-006 | 执行时间线 | 展示 plan/tool/patch/result | P4-003 | 事件顺序正确 |
| HCODE-P4-007 | Diff 面板 | 展示文件变更 | P4-006 | diff 可读 |
| HCODE-P4-008 | Approval 面板 | 接受/拒绝变更 | P4-007 | 不绕过 Codex approval |
| HCODE-P4-009 | Harmony 项目面板 | 展示 P1 报告 | P4-004 | 结构树显示 |
| HCODE-P4-010 | Build 诊断面板 | 展示 P2 diagnostics | P4-009 | 错误列表显示 |
| HCODE-P4-011 | Log 面板 | 展示 hilog / build log | P4-010 | 支持筛选 |
| HCODE-P4-012 | Skill 管理页面 | 展示 HCode Skills | P4-005 | 可启用禁用 |
| HCODE-P4-013 | Knowledge 浏览器 | 查看知识库 | P4-012 | 可检索 |
| HCODE-P4-014 | 模型配置页面 | provider/model/key 设置 | P4-005 | 配置保存 |
| HCODE-P4-015 | 任务历史页面 | 参考 Reasonix 优秀体验 | P4-005 | 可搜索/恢复 |
| HCODE-P4-016 | 报告导出 | 导出 md/json/html | P4-010 | 导出成功 |
| HCODE-P4-017 | HCode 品牌接入 | 图标/机器人/命名 | P4-002 | 界面统一 |
| HCODE-P4-018 | Windows 打包 spike | 生成可安装包 | P4-002 | 可安装运行 |
| HCODE-P4-019 | P4 可用性测试 | 小尺寸、长任务、失败恢复 | P4-001~018 | 报告完成 |
| HCODE-P4-020 | P4 验收报告 | 桌面端闭环验收 | P4-019 | 报告通过 |

## P4 退出标准

- 桌面端可连接 Codex app-server；
- 可打开项目、提交任务、查看时间线；
- 可展示 diff / approval；
- 可展示 Harmony 项目报告和诊断；
- 有基础打包能力。
