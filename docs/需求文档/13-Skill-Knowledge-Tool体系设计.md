# Skill / Knowledge / Tool 体系设计

## Skill

Skill 负责任务行为规范。

示例：

- ArkTS Fix Skill：如何修 ArkTS 错误。
- WebView Debug Skill：如何排查 runJavaScript / HTML 注入。
- Video Performance Skill：如何排查短视频首帧、滑动、pool、surface。

## Knowledge

Knowledge 负责长期知识。

建议：

- ArkTS 类型系统。
- ArkUI 状态管理。
- hvigor 构建。
- hdc 命令。
- hilog 解析。
- WebView 调试。
- 视频性能。
- 迁移规则。

## Tool

Tool 负责真实命令执行与结构化输出。

第一批：

- Project Detector。
- Project Analyzer。

第二批：

- hvigor。
- ohpm。
- hdc。
- hilog。

## 使用策略

- 先识别项目。
- 再选择 Skill。
- 再读取 Knowledge。
- 再调用 Tool。
- 再生成 patch。
- 再通过 Codex approval。
