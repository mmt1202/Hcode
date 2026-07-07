# P2 任务拆解：Harmony 工具链与诊断闭环


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## P2 目标

让 HCode 能调用 HarmonyOS 工具链，捕获日志，解析错误，并形成构建诊断到修复建议的闭环。

## P2 任务清单

| ID | 任务 | 描述 | 依赖 | 验收 |
|---|---|---|---|---|
| HCODE-P2-001 | 创建 hcode-harmony-tools crate | 工具链模块 | P1 | cargo check 通过 |
| HCODE-P2-002 | 定义 ToolResult | 统一 stdout/stderr/exitCode/diagnostics | P2-001 | 单元测试通过 |
| HCODE-P2-003 | 实现 hcode doctor | 检查 hvigor/ohpm/hdc/hilog 环境 | P2-002 | 输出环境报告 |
| HCODE-P2-004 | 封装 hvigor build | 执行构建并捕获日志 | P2-002 | 能返回构建结果 |
| HCODE-P2-005 | 封装 hvigor clean | 执行 clean | P2-004 | 可执行 |
| HCODE-P2-006 | 封装 ohpm install | 安装依赖 | P2-002 | 可执行并捕获日志 |
| HCODE-P2-007 | 封装 ohpm list | 分析依赖 | P2-006 | 输出依赖列表 |
| HCODE-P2-008 | 封装 hdc target list | 读取设备 | P2-002 | 输出设备清单 |
| HCODE-P2-009 | 封装 hdc install | 安装 hap，标记高风险 | P2-008 | 必须走审批 |
| HCODE-P2-010 | 封装 hdc launch | 启动应用，标记中/高风险 | P2-008 | 返回状态 |
| HCODE-P2-011 | 封装 hilog read | 读取日志并支持过滤 | P2-008 | 输出日志片段 |
| HCODE-P2-012 | 实现 hvigor 日志解析 | 解析错误文件/行/错误码 | P2-004 | diagnostics 正确 |
| HCODE-P2-013 | 实现 ArkTS 错误分类 | 第一批错误码分类 | P2-012 | 样例测试通过 |
| HCODE-P2-014 | 实现诊断报告生成 | 从 ToolResult 生成报告 | P2-012 | 报告可读 |
| HCODE-P2-015 | 接入 Codex exec/approval | 工具命令走原有安全链路 | P2-004~011 | 不绕过 approval |
| HCODE-P2-016 | 构建失败修复闭环 spike | build→diagnose→plan→patch→build | P2-015 | 完成一次样例闭环 |
| HCODE-P2-017 | Windows 路径兼容测试 | 中文/空格/盘符路径 | P2-004 | 测试通过 |
| HCODE-P2-018 | P2 回归测试 | 原能力不破坏 | P2-001~017 | 回归通过 |
| HCODE-P2-019 | P2 验收报告 | 记录工具链能力和限制 | P2-018 | 报告完成 |

## P2 退出标准

- hcode doctor 可检查环境；
- hvigor/ohpm/hdc/hilog 工具可用；
- 构建错误能结构化解析；
- 高风险命令走 approval；
- 至少完成一次构建失败修复闭环。
