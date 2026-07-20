# ArkUI 页面工程知识

- 先读取模块 manifest、页面路由、资源和相邻组件，再确定页面边界。
- 页面必须显式覆盖 loading、empty、error、offline、permission denied 和 content 状态。
- `@State` 只保存页面本地状态；父子组件状态按项目支持的 ArkUI 装饰器保持单一所有权。
- 列表使用稳定业务 key，避免大范围状态刷新和在 `build()` 中执行副作用。
- 布局按可用窗口宽度、字体缩放、横竖屏和安全区适配，不绑定单一设备尺寸。
- 用户可见字符串、颜色和尺寸优先复用现有资源与设计 token。
- 通过现有 Codex approval/exec 运行最小模块 hvigor 构建，并在真机相关任务中检查 hilog。
