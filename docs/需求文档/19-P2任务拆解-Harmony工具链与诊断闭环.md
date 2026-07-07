# P2 任务拆解：Harmony 工具链与诊断闭环

## 阶段目标

让 HCode 能调用 HarmonyOS 工具链并理解结果。

## 任务

- hvigor build 封装。
- ohpm install 封装。
- hdc list targets。
- hdc install / launch。
- hilog read。
- 构建日志解析。
- 诊断报告生成。

## 验收

- 能对测试 HarmonyOS 项目执行构建命令。
- 能捕获 stdout / stderr / exit code。
- 能输出结构化 diagnostics。
- 不绕过 Codex execpolicy / approval。
