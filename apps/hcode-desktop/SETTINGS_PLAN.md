# 设置功能完善计划

## 现状分析

### 已有的设置页面（apps/hcode-desktop）
✅ 基础结构完整：
- SettingsCenter.tsx（主容器）
- SettingsPage.tsx（路由）
- settingsCatalog.ts（70+ 设置项定义）
- 10+ 个设置面板组件

### 主要问题
1. ❌ 很多页面是占位符或假数据
2. ❌ 没有连接真实 Runtime API
3. ❌ UI 简陋，缺少交互反馈
4. ❌ 缺少验证和错误处理

### Reasonix 参考
✅ SettingsPanel.tsx - 完整的设置中心实现
✅ DiagnosticsSettingsPage.tsx - 诊断页面
✅ 主题/字体/缩放等 UI 设置
✅ Provider/API Key 管理
✅ 完善的错误处理和加载状态

---

## 优先级任务

### Task #10: 模型和 Provider 设置（最重要）
**当前状态：** ModelProviderSettings.tsx 已有基础
**需要完善：**
1. ✅ 显示真实 Provider 列表（runtime.providerDefaults）
2. ✅ API Key 验证（runtime.validateProviderConfig）
3. ❌ 余额和用量显示
4. ❌ Base URL 配置
5. ❌ 模型选择改进

### Task #11: 权限和审批设置
**当前状态：** 部分实现在 CoreProductSettingsPanels.tsx
**需要完善：**
1. ❌ 审批模式可视化选择
2. ❌ Sandbox 模式配置
3. ❌ 文件系统权限范围
4. ❌ Permission profiles

### Task #12: HarmonyOS 工具链设置
**当前状态：** HCodeProjectSettingsPanels.tsx 和 HCodeRuntimeSettingsPanels.tsx
**需要完善：**
1. ❌ DevEco Studio 路径检测
2. ❌ hvigor/ohpm/hdc 检测
3. ❌ hilog 配置
4. ❌ 工具链诊断

---

## 实现策略

### 阶段 1: 完善现有页面（2-3小时）
重点：移除假数据，连接 Runtime API

**文件清单：**
1. ModelProviderSettings.tsx - 模型设置
2. CoreProductSettingsPanels.tsx - 通用/权限设置
3. HCodeRuntimeSettingsPanels.tsx - Harmony 设置
4. SecretsSettings.tsx - 秘钥管理
5. McpSettings.tsx - MCP 服务器

### 阶段 2: 参考 Reasonix 改进 UI（1-2小时）
**借鉴内容：**
- 加载状态和错误处理
- 表单验证和反馈
- 主题和字体选择器
- 诊断和状态显示

### 阶段 3: 新增缺失功能（1-2小时）
- 环境变量配置
- Git worktrees 配置
- 数据导入导出
- 许可证和版本信息

---

## 立即开始

我现在将按照优先级开始完善，从最重要的模型和 Provider 设置开始。
