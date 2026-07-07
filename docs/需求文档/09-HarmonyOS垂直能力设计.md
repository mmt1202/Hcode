# HarmonyOS 垂直能力设计


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## 1. 目标

让 Codex 从“通用代码 Agent”变成“懂 HarmonyOS 工程的专业 Agent”。关键不是让模型知道几个名词，而是让它能识别项目、调用工具、解析错误、生成符合 ArkTS / ArkUI 规则的 patch，并能验证构建结果。

## 2. Harmony Project Detector

### 识别文件

- `oh-package.json5`
- `build-profile.json5`
- `hvigorfile.ts`
- `module.json5`
- `AppScope/app.json5`
- `entry/src/main/ets`
- `entry/src/main/resources`
- `entry/src/main/module.json5`

### 输出模型

```json
{
  "isHarmonyProject": true,
  "projectType": "harmony_app",
  "modules": [],
  "entryModule": "entry",
  "arktsRoots": [],
  "manifestFiles": [],
  "buildFiles": [],
  "packageFiles": [],
  "riskHints": []
}
```

## 3. 项目结构分析

扫描：

- pages；
- views；
- components；
- viewmodels；
- models；
- services；
- api；
- router；
- resources；
- constants；
- utils。

报告：

- 项目类型；
- 模块结构；
- 页面结构；
- 组件关系；
- 状态管理；
- 接口调用；
- 构建配置；
- 潜在风险。

## 4. 工具链能力

| 工具 | 功能 | 风险等级 |
|---|---|---|
| hvigor build | 构建项目 | 中 |
| hvigor clean | 清理构建 | 中 |
| ohpm install | 安装依赖 | 中 |
| ohpm list | 查看依赖 | 低 |
| hdc target list | 查看设备 | 低 |
| hdc install | 安装应用 | 高 |
| hdc shell | 设备命令 | 高 |
| hilog | 日志读取 | 低/中 |

## 5. ArkTS 错误分类

第一批错误库：

- `arkts-no-untyped-obj-literals`
- `arkts-no-any-unknown`
- `arkts-no-structural-typing`
- 装饰器使用错误；
- `@State` / `@Prop` / `@Link` / `@ObjectLink` 错误；
- import 路径错误；
- UI 组件参数类型错误；
- Promise / async 类型错误；
- WebView controller 调用时序错误。

## 6. WebView 专项能力

覆盖：

- `runJavaScript` 时序；
- JS 方法是否挂到 window；
- JSON 注入转义；
- HTML 内容高度；
- WebView 渲染截断；
- ArkTS 与 HTML 双端日志；
- 本地资源加载路径。

## 7. Video 专项能力

覆盖：

- 首帧不播放；
- Swiper 滑动后不播放；
- 播放池 acquire / release；
- 预热 / preparing / prepared / playing 状态；
- surfaceId 切换；
- 只允许一个视频播放；
- 快速滑动性能；
- 日志埋点策略。

## 8. 上架交付能力

后续覆盖：

- bundleName / versionCode / versionName；
- 权限声明；
- 隐私合规；
- 签名配置；
- 图标与启动图；
- 构建产物检查；
- AppGallery checklist。
