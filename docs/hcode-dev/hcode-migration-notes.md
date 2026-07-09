# HCode Migration Notes

## 当前定位

`codex-rs/hcode-migration` 是 HCode 迁移复刻引擎的 IR、规划和骨架生成层。

当前目标是把 Android / React Native / Flutter / 小程序 / Web/H5 迁移信息结构化，并生成需要通过文件审批链落地的 HarmonyOS 目标骨架：

- 源项目技术栈识别。
- 页面/组件/路由/API/状态/资源映射。
- 风险等级与人工处理点。
- 任务计划与目标路径提示。

## 当前能力

### 源项目识别

- Android: `AndroidManifest.xml`、`app/src/main/AndroidManifest.xml`、Gradle root files。
- React Native: `package.json` 中 `react-native` 依赖，根 `index.js`、`App.js`、`App.tsx`。
- Flutter: `pubspec.yaml`、`lib/main.dart`。
- 小程序: `app.json`、`project.config.json`、`pages` 目录。
- Web/H5: `package.json`、`index.html`、`public/index.html`。

### 迁移映射

- 页面 -> `entry/src/main/ets/pages`
- 组件 -> `entry/src/main/ets/components`
- 路由 -> `entry/src/main/resources/base/profile`
- API -> `entry/src/main/ets/api`
- 状态 -> `entry/src/main/ets/state`
- 资源 -> `entry/src/main/resources/base/media`

### 风险模型

- `UnknownSourceStack`
- `NativePlatformApis`
- `CrossPlatformBridge`
- `ComplexStateManagement`
- `MissingRouteMap`
- `ManualResourceReview`

## 当前 CLI 接口

- `hcode migration detect [SOURCE_ROOT]`
- `hcode migration plan [SOURCE_ROOT] --target <TARGET_PROJECT>`
- `hcode skills route-migration [SOURCE_ROOT] --target <TARGET_PROJECT>`

## 当前边界

- 不执行源项目。
- 不调用真实 HarmonyOS 工具链。
- 不直接写入目标 Harmony 工程。
- 不绕过 Codex approval/execpolicy。
- 不读写模型 key 或登录态。

## 下一步

1. 评估在 approval 边界内生成 HarmonyOS 页面/组件 skeleton。
2. 用真实 Android/RN/Flutter/小程序样本扩展迁移风险规则。
3. 将迁移报告接入 app-server/Desktop 的正式 API 与桌面工作流，包括规划、骨架生成、文件审批、结果回读和诊断展示。

## 验证状态

- `just test -p codex-hcode-migration`: 4/4 通过。
- `just test -p codex-hcode-cli`: 8/8 通过。
- `just test -p codex-hcode-skills`: 4/4 通过。
- `cargo check -p codex-hcode-migration -p codex-hcode-skills -p codex-hcode-cli`: 通过。
- `just fix -p codex-hcode-migration`、`just fix -p codex-hcode-skills`、`just fix -p codex-hcode-cli`: 通过。
