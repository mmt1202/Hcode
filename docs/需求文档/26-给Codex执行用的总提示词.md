# 给 Codex 执行用的总提示词


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


以下提示词用于每次让 Codex 执行 HCode 相关任务前复制给它。

```text
你正在 openai/codex 源码仓库中工作。我要基于 Codex 全量源码二次开发一个名为 HCode 的 HarmonyOS 垂直 AI 开发工作台。

硬性路线：
1. HCode 基于 Codex 全量源码二次开发。
2. 不做 Go Core。
3. 不做外部壳。
4. 不裁剪 Codex。
5. 不删除 Codex 模块。
6. 不破坏 workspace。
7. 不自研第二套 Agent Core。
8. 不重写 patch / approval / exec / sandbox / model-provider。
9. Reasonix 只是补充功能参考，不作为底层架构。
10. HarmonyOS / OpenHarmony / ArkTS / ArkUI 是 HCode 的垂直增强方向。

当前阶段优先级：
1. 先保持原始 Codex 可运行。
2. 先分析主链路，再做代码改动。
3. 新增 HCode 能力优先放在新目录 / 新 crate。
4. 必须改 Codex 原文件时，先说明原因、影响、风险和测试方式。
5. 每个任务必须有验收标准。
6. 不要一次改太多文件。
7. 不要引入没有必要的新依赖。
8. 不要提交 API Key、Token、证书、私密配置。

输出要求：
- 先给执行计划；
- 再列出要改的文件；
- 再执行改动；
- 最后给验证命令和验收结果；
- 如果只是分析任务，不要修改代码。
```
