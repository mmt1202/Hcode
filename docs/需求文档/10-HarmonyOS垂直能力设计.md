# HarmonyOS 垂直能力设计

## 一、Project Detector

第一优先级能力。

输入：项目根目录。  
输出：ProjectInfo。

识别：

- `oh-package.json5`
- `build-profile.json5`
- `hvigorfile.ts`
- `module.json5`
- `AppScope/app.json5`
- `entry/src/main/ets`
- 多 module。

## 二、Project Analyzer

基于 Detector 输出进一步分析：

- 页面结构。
- 组件结构。
- 路由结构。
- API 层。
- 状态管理。
- 资源文件。
- 可能风险。

## 三、Toolchain Tools

后续封装：

- `hcode.hvigor_build`
- `hcode.ohpm_install`
- `hcode.hdc_list_targets`
- `hcode.hdc_install_hap`
- `hcode.hilog_read`

## 四、Diagnostic Engine

输入：构建日志、hilog、源码片段。  
输出：结构化诊断。

支持：

- ArkTS 类型错误。
- ArkUI 状态错误。
- WebView 注入错误。
- Video/Swiper 生命周期问题。
- hvigor 构建配置错误。

## 五、Knowledge

建议目录：

```text
knowledge/hcode/arkts/
knowledge/hcode/arkui/
knowledge/hcode/toolchain/
knowledge/hcode/debug/
knowledge/hcode/migration/
```

## 六、Skills

建议 Skills：

- ArkTS Fix。
- ArkUI Page Generate。
- Harmony WebView Debug。
- Harmony Video Performance。
- Harmony Migration。
- AppGallery Launch。
