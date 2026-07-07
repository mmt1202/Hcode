# 技术架构设计：Codex 源码二开版


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## 1. 总体架构

```text
HCode Studio Desktop
        ↓
Codex app-server / app-server-protocol
        ↓
Codex core / protocol / model-provider / tools / skills / memories
        ↓
Codex exec / sandbox / approval / patch / file-system / git-utils
        ↓
HCode Harmony Vertical Layer
        ↓
HarmonyOS Toolchain / Knowledge / Diagnostics / Migration
```

## 2. 仓库改造原则

HCode 基于 Codex 全量源码，不裁剪，不删除模块，不破坏 workspace。新增能力优先以新增目录和新增 crate 的方式进入。

建议新增目录：

```text
codex-rs/hcode-core/
codex-rs/hcode-harmony/
codex-rs/hcode-harmony-tools/
codex-rs/hcode-harmony-skills/
codex-rs/hcode-migration/
knowledge/hcode/harmony/
docs/hcode/
apps/hcode-studio/
scripts/hcode/
```

## 3. HCode 核心层

`hcode-core` 负责：

- HCode product identity；
- HCode feature flags；
- HCode config；
- HCode task mode；
- HCode context injector；
- HCode report schema；
- HCode 与 Codex 主链路的轻量适配。

## 4. Harmony 垂直层

`hcode-harmony` 负责：

- 项目识别；
- 项目结构扫描；
- 页面/组件/API/状态分析；
- JSON5 配置解析；
- HarmonyContext 生成；
- HarmonyProjectReport 生成。

## 5. Toolchain 层

`hcode-harmony-tools` 负责包装：

- hvigor；
- ohpm；
- hdc；
- hilog；
- doctor；
- parser；
- diagnostics。

所有命令执行仍然走 Codex exec / approval / sandbox 机制，不直接另起系统执行器。

## 6. Skill 层

`hcode-harmony-skills` 负责维护 Skill 定义、提示词、样例和任务模式映射。Skill 不应该写死在模型提示词中，而应通过 Codex skills 机制加载。

## 7. Migration 层

`hcode-migration` 负责 MigrationIR 和迁移报告。前期先做分析和报告，不承诺一步自动生成完整可运行项目。

## 8. Desktop 层

`apps/hcode-studio` 负责桌面端产品化。桌面端不直接改文件，不直接调用模型，不直接执行 shell，而是通过 app-server / protocol 与 Codex 主体通信。

## 9. 修改 Codex 原文件的策略

| 场景 | 策略 |
|---|---|
| 只是新增 Harmony 项目识别 | 新增 crate，不动 core |
| 需要任务开始注入 HarmonyContext | 找 context 构造入口，做最小接入 |
| 需要新增工具 | 复用 Codex tool / exec 注册机制 |
| 需要新增 Skill | 复用 skills / core-skills 机制 |
| 需要桌面端展示 | 优先通过 app-server protocol 增加事件或扩展字段 |
| 必须改 protocol | 先写 schema 设计和兼容性方案 |

## 10. 禁止架构

- `go-core/`；
- 第二套 Agent Runtime；
- 第二套 patch；
- 第二套 approval；
- 第二套 model gateway；
- Desktop 直接改文件；
- Tool 绕过 approval；
- 把 Reasonix 后端架构直接搬进来。
