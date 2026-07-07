# 技术架构设计：Codex 源码二开版

## 总体架构

```text
HCode Desktop / Studio
        ↓
Codex app-server / app-server-protocol
        ↓
Codex Agent Core / Protocol / Patch / Exec / Sandbox / Model / Skills / Memories
        ↓
HCode HarmonyOS Vertical Layer
        ↓
HarmonyOS Toolchain / Knowledge / Diagnostic / Migration / Launch
```

## 关键原则

- Codex 主链路保持为底座。
- HCode 垂直能力以新增模块接入。
- 第一阶段新增 `hcode-harmony` crate，不直接改 core。
- 后续通过 app-server、skills、tools、knowledge 逐步接入。

## 新增模块建议

```text
codex-rs/hcode-harmony/        # HarmonyOS 项目识别与基础分析
codex-rs/hcode-tools/          # hvigor / ohpm / hdc / hilog 工具封装
codex-rs/hcode-skills/         # ArkTS / ArkUI / WebView / Video Skills
codex-rs/hcode-migration/      # 迁移复刻 IR
knowledge/hcode/               # 垂直知识库
skills/hcode/                  # HCode skill 文件
apps/hcode-desktop/            # 后续桌面端
```

## 第一阶段架构

第一阶段只做：

```text
codex-rs/hcode-harmony
```

负责：

- 项目识别。
- 结构扫描。
- 输出 ProjectInfo。
- 提供测试。

暂不接入：

- core。
- app-server。
- patch。
- exec。

## 后续接入点

- app-server：为 Desktop 提供 Harmony 项目状态和诊断报告。
- skills：自动加载 ArkTS / ArkUI Skill。
- exec：封装 hvigor / hdc / ohpm / hilog。
- model-provider：保持 Codex 原有模型机制，不重写。
- patch：保持 Codex 原 patch 机制。
