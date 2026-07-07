# Skill / Knowledge / Tool 体系设计


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## 1. 三层定义

| 层 | 作用 | 示例 |
|---|---|---|
| Skill | 告诉 Agent 怎么做 | ArkTS Fix Skill、WebView Debug Skill |
| Knowledge | 告诉 Agent 相关知识 | ArkTS 类型系统、hvigor 错误库 |
| Tool | 让 Agent 执行动作 | hvigor build、hdc list、hilog read |

## 2. Skill 设计

建议目录：

```text
codex-rs/hcode-harmony-skills/
├── arkts-fix/
│   ├── SKILL.md
│   └── examples/
├── arkui-page-generate/
├── harmony-webview-debug/
├── harmony-video-performance/
├── harmony-migration/
└── appgallery-launch/
```

## 3. Knowledge 设计

建议目录：

```text
knowledge/hcode/harmony/
├── arkts/
├── arkui/
├── toolchain/
├── debug/
├── migration/
└── launch/
```

第一批知识文件：

- `arkts/no-untyped-object-literals.md`
- `arkts/state-decorators.md`
- `arkui/page-structure.md`
- `debug/webview-run-javascript.md`
- `debug/video-swiper-player.md`
- `toolchain/hvigor-build.md`
- `toolchain/hdc-hilog.md`

## 4. Tool 设计

Tool 必须遵循：

- 不直接绕过 Codex exec；
- 高风险命令必须走 approval；
- 返回结构化结果；
- 保留 raw log；
- 提供 diagnostics。

Tool 返回结构：

```json
{
  "tool": "hcode.hvigor_build",
  "success": false,
  "exitCode": 1,
  "durationMs": 12345,
  "stdout": "...",
  "stderr": "...",
  "diagnostics": []
}
```

## 5. 任务模式到 Skill 映射

| 任务模式 | Skill | Knowledge | Tool |
|---|---|---|---|
| 构建失败 | ArkTS Fix / hvigor diagnostic | hvigor / arkts errors | hvigor build |
| WebView 问题 | WebView Debug | webview-run-javascript | hilog / file scan |
| 视频问题 | Video Performance | video-swiper-player | hilog / file scan |
| 页面开发 | ArkUI Page Generate | arkui page structure | file edit / build |
| 迁移任务 | Migration Skill | migration rules | project scan |
| 上架检查 | Launch Skill | appgallery checklist | build / config scan |
