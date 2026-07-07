# P1 任务拆解：Harmony 项目识别与报告

## 阶段目标

实现 HCode 第一项真正的 HarmonyOS 垂直能力：项目识别与基础分析。

## 任务

| ID | 任务 | 产物 | 验收 |
|---|---|---|---|
| P1-001 | 新增 hcode-harmony crate | Rust crate | 能 cargo check |
| P1-002 | 定义 ProjectType | Rust enum | 单测覆盖 |
| P1-003 | 定义 ProjectInfo | Rust struct | 单测覆盖 |
| P1-004 | 实现 ProjectDetector | detector | 能识别 fixtures |
| P1-005 | 添加 fixtures | tests/fixtures | 覆盖 10 类项目 |
| P1-006 | 添加 Windows 路径测试 | test | 通过 |
| P1-007 | 输出项目分析报告设计 | doc | report schema |

## 后续

P1 第二轮接入项目分析报告生成器，并准备 app-server 接入。
