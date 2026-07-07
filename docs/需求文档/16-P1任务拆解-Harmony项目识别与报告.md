# P1 任务拆解：Harmony 项目识别与报告


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## P1 目标

让 HCode 能识别 HarmonyOS / OpenHarmony 工程，生成项目结构报告，并把项目上下文注入 Codex 任务中。

## P1 任务清单

| ID | 任务 | 描述 | 依赖 | 验收 |
|---|---|---|---|---|
| HCODE-P1-001 | 创建 hcode-harmony crate | 建立 Harmony 垂直模块 | P0 | cargo check 通过 |
| HCODE-P1-002 | 定义 HarmonyProjectInfo | 项目识别输出结构 | P1-001 | 结构体和序列化测试通过 |
| HCODE-P1-003 | 实现 JSON5 文件探测 | 扫描 oh-package/build-profile/module/app.json5 | P1-002 | fixtures 测试通过 |
| HCODE-P1-004 | 实现 hvigorfile 探测 | 识别 hvigorfile.ts/js | P1-003 | 测试通过 |
| HCODE-P1-005 | 实现 ArkTS 根目录探测 | 识别 src/main/ets | P1-003 | 测试通过 |
| HCODE-P1-006 | 实现模块扫描 | entry/feature/har/hsp 模块识别 | P1-005 | 输出模块列表 |
| HCODE-P1-007 | 实现页面扫描 | 扫描 pages/views | P1-006 | 输出页面树 |
| HCODE-P1-008 | 实现组件扫描 | 扫描 components/common/widgets | P1-006 | 输出组件树 |
| HCODE-P1-009 | 实现 service/api 扫描 | 扫描网络层和服务层 | P1-006 | 输出服务概览 |
| HCODE-P1-010 | 实现状态管理扫描 | 识别装饰器使用 | P1-007 | 输出状态报告 |
| HCODE-P1-011 | 实现 HarmonyProjectReport | 生成 Markdown/JSON 报告 | P1-002~010 | 报告文件生成 |
| HCODE-P1-012 | 实现 project doctor 基础项 | 检查缺失配置和目录异常 | P1-011 | 输出风险提示 |
| HCODE-P1-013 | 加入 fixtures 样例 | 准备至少 3 个样例结构 | P1-001 | 测试覆盖 |
| HCODE-P1-014 | 接入 CLI spike | 通过隐藏命令或测试命令运行 detector | P1-011 | 能从命令行输出报告 |
| HCODE-P1-015 | 设计 context injector | 设计如何把 HarmonyContext 注入 Codex | P1-011 | 设计文档通过 |
| HCODE-P1-016 | 最小接入 context | 在不破坏主链路前提下注入只读上下文 | P1-015 | Codex 能感知项目类型 |
| HCODE-P1-017 | 项目分析任务模板 | 生成项目分析 prompt 模板 | P1-016 | 输出稳定报告 |
| HCODE-P1-018 | 桌面端数据结构预留 | 为 P4 定义 project summary schema | P1-011 | schema 文档存在 |
| HCODE-P1-019 | P1 回归测试 | 确认 Codex 原能力未破坏 | P1-001~018 | 回归通过 |
| HCODE-P1-020 | P1 验收报告 | 总结识别准确率和问题 | P1-019 | 报告通过 |

## P1 退出标准

- 能识别 HarmonyOS 项目；
- 能输出项目结构 JSON 和 Markdown 报告；
- 有测试 fixtures；
- Codex 任务能感知当前项目是 HarmonyOS；
- 原 Codex 能力回归通过。
