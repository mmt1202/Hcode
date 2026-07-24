# HCode 设置中心重构需求规格

> 文档版本：v1.0  
> 文档状态：需求基线 / 开发依据  
> 适用产品：HCode Desktop · HCode Control Center  
> 更新日期：2026-07-24

## 1. 文档目标

把当前偏 Runtime 调试控制台的设置页面，升级为一套可理解、可配置、可验证、可恢复、可治理的成熟产品设置中心。

本次重构不是继续增加独立卡片，而是先建立统一的设置产品模型，再逐页迁移常规、模型、权限、MCP、Skills、插件、Hooks、机器人、Harmony 工具链、数据隐私和系统设置。

## 2. 当前问题

### 2.1 技术模块驱动

当前页面直接暴露 Provider、Secret Ref、Sandbox、RPC、TOML、Runtime summary 等内部概念。用户能看到很多状态，但难以判断：

- 应该修改哪一项；
- 修改影响当前项目还是全部项目；
- 当前值来自哪里；
- 保存是否真正生效；
- 是否需要重启；
- 失败后如何恢复。

### 2.2 作用域缺失

需要统一支持并展示以下作用域：

1. Managed / 企业策略；
2. 当前任务临时覆盖；
3. 项目本机 Local；
4. 项目 Project；
5. Profile 配置档案；
6. 用户全局 User；
7. 产品默认 Default。

每个可覆盖字段都必须展示最终生效值、值来源和覆盖链。

### 2.3 搜索粒度不足

当前搜索主要定位页面。新搜索必须能直接定位字段，例如：

- DeepSeek；
- 完全访问；
- 字体大小；
- 飞书 Token；
- MCP OAuth；
- SDK 路径。

点击搜索结果后，跳转到字段并短暂高亮。

### 2.4 保存机制不一致

当前存在实时预览、整页保存、按钮直接写 Runtime 等多种模式。新框架统一为：

- 简单设置：即时保存，可撤销；
- 复杂设置：草稿、Dirty State、差异预览、显式保存；
- 危险设置：影响预览、二次确认、审计记录；
- 需要重启：明确重启范围并提供操作按钮。

### 2.5 设置与诊断混合

用户设置、原始 Runtime 状态、路径、RPC 名称和错误列表不能继续全部平铺。页面分为：

- 普通设置主流程；
- 高级配置；
- 诊断抽屉。

## 3. 产品设计原则

1. **以用户目标命名**：使用“默认执行模式”“连接服务商”“测试连接”，避免把内部配置键当产品名称。
2. **作用域优先**：所有可覆盖字段显示作用域和来源。
3. **普通与高级分层**：普通模式覆盖高频任务，高级模式保留原始配置能力。
4. **状态可验证**：区分已保存、已应用、验证通过、需要重启和运行异常。
5. **最小权限**：危险权限有范围、有效期、审计和撤销能力。
6. **渐进披露**：复杂配置使用向导、详情抽屉和高级区域。
7. **可恢复**：支持撤销、恢复默认、导入导出、迁移和回滚。
8. **一致组件**：保存栏、状态、空状态、错误、危险确认和健康检查统一。

## 4. 新信息架构

### 4.1 个人与界面

- 常规；
- 外观；
- 快捷键；
- 通知；
- 无障碍；
- 配置档案与同步。

### 4.2 Agent 与模型

- 模型与服务商；
- 模型路由；
- Agent 默认行为；
- 计划与目标；
- 子代理；
- 规则与指令；
- Memory。

### 4.3 权限与安全

- 执行模式；
- 工具权限；
- 文件与目录权限；
- 网络与域名；
- Secret 与凭据；
- 审批记录；
- 工作区信任；
- 企业策略。

### 4.4 能力与扩展

- Skills；
- 插件；
- MCP；
- Hooks；
- 自定义命令。

### 4.5 Harmony 开发环境

- Harmony 工具链；
- SDK 与 API 版本；
- 构建环境；
- 设备与模拟器；
- 知识库与文档索引；
- 项目诊断。

### 4.6 外部集成

- 机器人接入；
- GitHub / GitLab；
- 飞书 / Slack；
- Webhooks；
- 其他连接器。

### 4.7 数据与隐私

- 数据存储；
- 上下文与历史记录；
- 导入导出；
- 数据清理；
- 遥测；
- 日志。

### 4.8 系统

- 更新；
- Runtime；
- 网络代理；
- 诊断；
- 版本；
- 许可证；
- 实验功能。

## 5. 设置中心统一框架

### 5.1 Settings Schema

每个设置项必须通过统一 Schema 注册，至少包含：

```ts
export type SettingDefinition<T> = {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  scopes: SettingScope[];
  defaultValue: T;
  validation?: SettingValidation<T>;
  restartRequirement: "none" | "runtime" | "window" | "application";
  riskLevel: "normal" | "sensitive" | "danger";
  advanced?: boolean;
};
```

### 5.2 Effective Value

统一返回：

```ts
export type EffectiveSetting<T> = {
  settingId: string;
  value: T;
  source: SettingScope;
  overrides: Array<{ scope: SettingScope; value: T }>;
  managed: boolean;
  restartPending: boolean;
  validationState: "valid" | "invalid" | "checking" | "unknown";
};
```

### 5.3 页面结构

每个页面统一包含：

1. 紧凑页面头部；
2. 作用域切换；
3. 页面状态摘要；
4. 设置分组；
5. 高级配置入口；
6. 诊断抽屉；
7. 复杂页面固定保存栏。

### 5.4 搜索索引

搜索索引包含：

- 页面标题；
- 字段名称；
- 字段说明；
- 中英文关键词；
- 旧配置键；
- Provider、MCP、Skill、插件和集成名称；
- 错误与重启状态。

### 5.5 统一状态

所有页面复用以下状态：

- 正在加载；
- 已保存；
- 未保存；
- 保存失败；
- 已应用；
- 需要重启；
- 被项目覆盖；
- 被企业策略锁定；
- 验证失败；
- 连接异常；
- 状态过期。

## 6. 页面需求

### 6.1 常规

保留并完善：

- 语言；
- 默认工作区；
- 默认 Shell / Terminal Profile；
- 恢复最近工作区；
- 开机启动；
- 启动时行为；
- 默认新任务模式；
- 默认执行模式；
- 草稿自动保存；
- 崩溃恢复；
- 退出时后台目标处理；
- 链接和附件默认行为。

常规页只显示用户友好的“默认执行模式”，不再重复展示 approval policy、sandbox mode 和 web search 三组技术字段。

### 6.2 外观

支持：

- 浅色、深色、跟随系统；
- 主题风格；
- UI、代码、对话和 Markdown 字体；
- 字号、行高、字重和字体连字；
- 缩放、密度和内容宽度；
- 侧边栏宽度；
- 状态栏项目及排序；
- 高对比和色弱模式；
- 减少动画；
- 关闭透明和模糊；
- 实时预览；
- 导入、导出和恢复默认。

### 6.3 快捷键

支持：

- 搜索命令和按键；
- 快捷键录制；
- 冲突检测及跳转；
- 只显示已修改或冲突；
- 上下文条件；
- 同一命令多个绑定；
- 禁用命令；
- Windows、macOS、Linux 独立映射；
- VS Code、JetBrains、Cursor 预设；
- 导入导出；
- 打开高级 JSON。

### 6.4 模型与服务商

拆分为四个页签。

#### 服务商

- 添加、编辑、删除、启用和停用；
- Provider 模板；
- Base URL；
- 认证方式；
- 测试连接；
- 连接延迟；
- 最后错误；
- 导入导出不含密钥的配置。

#### 模型

- 模型名称、Provider、上下文窗口、输入模态；
- Reasoning 档位；
- Tool Calling、Vision、Image Generation、Web Search；
- 价格、延迟、可用状态和数据来源；
- 隐藏、收藏、别名和自定义模型；
- 刷新及测试模型；
- 默认推理强度。

#### 路由

按普通对话、规划、代码实现、代码审查、UI 设计、文档检索、子代理、图像分析设置：

- 主模型；
- Fallback；
- 推理强度；
- 最大重试；
- 超时；
- 费用上限。

#### 密钥

- 是否已配置；
- 最后更新时间；
- 测试、替换和删除；
- Secret 来源和作用域；
- 环境变量映射；
- 轮换提醒；
- 敏感值提交后立即清空。

原始 TOML 编辑器进入高级模式。

### 6.5 权限与安全

第一层提供统一执行模式：

- 只读；
- 询问模式；
- 自动执行；
- 完全访问；
- 自定义。

高级规则按“允许 / 询问 / 拒绝”管理：

- 读取、修改、创建和删除文件；
- Shell 命令；
- Git commit / push；
- 网络；
- MCP、Skills、Hooks；
- Secret；
- 工作区外路径；
- 安装依赖；
- 系统修改。

还必须支持：

- 可读、可写目录；
- 拒绝文件模式；
- 允许和拒绝域名；
- 临时授权有效期；
- 当前任务、当前项目和全局授权；
- 审批历史；
- 授权撤销；
- 完全访问影响预览。

### 6.6 MCP

使用连接向导：

1. 选择来源；
2. 选择 stdio / Streamable HTTP / SSE；
3. 配置命令、URL、Headers 和环境变量；
4. 配置 OAuth 或 Token；
5. 检查权限；
6. 测试连接；
7. 预览 Tools、Resources 和 Prompts；
8. 保存。

支持：

- 健康状态、延迟、最后成功和最后错误；
- 自动重连；
- Tool / Resource 单独启用；
- 全局或项目作用域；
- Tool 参数 Schema；
- 调用测试；
- Runtime 日志；
- 导入导出；
- 可信来源和权限预览。

### 6.7 Skills

分组显示：

- 已启用；
- 项目 Skills；
- 用户 Skills；
- HCode 内置；
- 插件提供；
- 推荐；
- 加载失败。

详情展示：

- 名称、作者、版本、来源和说明；
- Scope 和触发方式；
- Slash Command；
- 是否自动触发；
- 所需工具、MCP 和权限；
- 文件、脚本和依赖；
- 最近使用和运行结果；
- 更新状态。

操作包括启停、测试、打开目录、编辑、复制、导入导出、创建、从对话生成、更新和回滚。

### 6.8 插件

改造成应用商店：

- 已安装、可更新、推荐、Marketplace、本地插件；
- 插件图标、作者、版本、截图、更新日志和来源；
- 权限、Skills、Hooks、MCP、Apps 和兼容版本；
- 安装前权限确认；
- 全局或项目启用；
- 自动更新、版本锁定和回滚；
- 依赖、冲突和卸载数据清理。

### 6.9 Hooks

支持：

- Hook 模板；
- 文件选择器和脚本编辑器；
- Payload 预览；
- 测试运行和测试输入；
- stdout / stderr 日志；
- 最近运行记录；
- 超时、重试和失败策略；
- 环境变量、网络和 Secret 权限；
- 项目、用户和企业作用域；
- 顺序、并行和串行。

缺少专用全局 Hooks RPC 时，继续保持只读，不用通用配置覆盖未知用户配置。

### 6.10 机器人接入

按平台提供向导，支持 QQ、微信、飞书等：

- 创建平台应用；
- 填写凭据；
- 配置回调和事件订阅；
- 验证 Endpoint；
- 测试消息；
- 启用连接。

管理：

- 连接状态、最近消息和错误；
- 私聊、群聊和 @触发规则；
- 默认 Agent、模型和执行模式；
- 用户、群组、审批者和管理员；
- 并发、频率、消息及附件限制；
- 工作时间；
- 审批通知；
- 外部会话与 HCode Thread 映射；
- 审计日志；
- 一键暂停全部机器人。

### 6.11 Harmony 工具链

作为 Harmony 开发环境管理器，管理：

- DevEco Studio；
- HarmonyOS / OpenHarmony SDK；
- API Version；
- Node.js、Java、ohpm、hvigor、hdc、hilog、CMake、Ninja；
- 模拟器和真机；
- 签名工具；
- Registry 和代理；
- 构建配置。

每项显示状态、当前版本、要求版本、路径、来源、兼容性和修复建议，并支持自动检测、手动选择、重新检测、一键修复、打开目录、复制路径和运行版本命令。

### 6.12 知识库与文档索引

支持：

- 官方 Git、本地目录和自定义 URL；
- 文档版本、分支、语言和 API 版本；
- 在线、离线和项目专用来源；
- 索引状态、进度、大小、数量、最后更新时间和 Source Commit；
- 增量更新、重建、清除和错误；
- 搜索测试和引用格式预览；
- Agent 自动引用策略；
- 团队自定义文档。

### 6.13 数据与隐私

展示存储占用：

- 对话；
- 附件；
- Memory；
- 索引；
- 日志；
- 缓存；
- 插件数据。

支持：

- 30 天、90 天、永久和自定义保留策略；
- JSON、Markdown、HTML、ZIP 和加密 ZIP；
- 按项目、时间和任务导出；
- 附件、日志和敏感字段预览；
- 分类删除；
- 危险删除影响预览；
- 遥测事件预览；
- Provider 数据处理说明；
- 隐私模式和诊断包上传开关。

### 6.14 通知

事件：

- 任务完成、失败、等待审批和等待输入；
- 目标暂停、完成和阻塞；
- 长任务状态；
- Provider 配额；
- MCP、Bot 和 Hook 异常；
- 工具链异常；
- 更新可用。

渠道：

- 应用内；
- 系统通知；
- 声音；
- 飞书、Slack、邮件和 Webhook。

支持勿扰时间、前台抑制、项目规则、通知合并、通知历史、点击跳转和测试通知。

### 6.15 更新、版本和诊断

更新页支持：

- Stable、Beta、Canary；
- 当前和最新版本；
- 更新内容、大小和兼容性；
- 自动检查和下载；
- 下载暂停与继续；
- 安装并重启；
- 退出时安装；
- 忽略版本；
- 更新失败重试；
- 升级检查点和回滚。

版本与诊断页展示 Desktop、App-server、Runtime、Codex core、Electron、Node、Chromium、配置格式和数据库版本，并支持复制版本、打开日志、打开数据目录、重启 Runtime 和导出支持包。

## 7. 全局交互规范

### 7.1 导航

- 左侧导航默认 276px，可拖动；
- 页面名不截断；
- 分组可折叠并记忆状态；
- 显示已修改、需重启和错误徽章；
- 主内容宽度 1040px，数据页可到 1180px；
- Hero 高度控制在 88-112px。

### 7.2 保存栏

复杂页面出现固定保存栏：

```text
有 3 项未保存更改    [放弃] [查看差异] [保存]
```

离开页面或关闭窗口时提示未保存内容。

### 7.3 危险确认

危险操作必须显示具体影响，而不是普通“是否确认”：

```text
删除此 Provider 将影响：
- 默认模型路由
- 4 个用户模型
- 2 个长任务
- 1 个机器人连接
```

严重操作要求输入名称确认。

### 7.4 普通与高级模式

普通模式隐藏配置键、路径、TOML、JSON、RPC 和原始 Runtime 字段；高级模式允许查看和编辑，并标明风险。

### 7.5 可访问性

- 完整键盘导航；
- 清晰 Focus Ring；
- 屏幕阅读器标签；
- 状态不能只靠颜色；
- 75%-200% 缩放不裁切；
- 支持减少动画；
- 中英文长度变化不破坏布局。

## 8. 工程要求

### 8.1 核心组件

- `SettingsScopeSwitcher`；
- `EffectiveValueSource`；
- `SettingsSaveBar`；
- `SettingsValidationSummary`；
- `RestartRequiredBanner`；
- `ManagedPolicyNotice`；
- `DangerImpactDialog`；
- `ConnectionHealthCard`；
- `SettingsDiagnosticsDrawer`；
- `SettingsSearchIndex`；
- `WizardShell`；
- `VirtualizedSettingsList`。

### 8.2 配置职责

- Desktop settings：界面、快捷键、通知、更新和应用偏好；
- User Runtime config：全局模型、执行模式、网络和 Agent 默认值；
- `.hcode/config.toml`：团队共享规则、Hooks、MCP 推荐配置和项目覆盖；
- Project local config：本机 SDK、设备、路径和私有覆盖；
- Encrypted Secret Store：API Key、Token、OAuth Refresh Token 和证书私钥；
- Managed Policy Store：组织强制规则。

### 8.3 一致性

- 使用 revision / expectedVersion 防止覆盖外部修改；
- 多配置写入采用事务或可回滚批次；
- 配置迁移版本化并保留备份；
- Secret 引用与真实 Secret 状态分离存储、联合展示；
- 页面读取 Effective Value，同时允许查看各层原值。

### 8.4 性能目标

- 设置首屏小于 500ms；
- 字段搜索小于 100ms；
- 大型列表虚拟化；
- 异步健康检查不阻塞页面；
- 搜索索引增量更新。

## 9. 测试要求

- Schema 单元测试：默认值、作用域、验证和迁移；
- 页面测试：Dirty State、保存、冲突、重启和策略锁定；
- E2E：Provider、MCP、权限、更新和数据清理；
- 视觉回归：浅色、深色、高 DPI、窄窗口；
- 安全测试：Secret 泄露、路径穿越、命令注入和危险确认绕过；
- 可访问性：键盘、屏幕阅读器、对比度和焦点顺序。

## 10. 实施计划

### P0-1 设置基础架构

- Settings Schema；
- 作用域切换；
- Effective Value 和 Value Source；
- 字段级搜索；
- 统一状态和保存栏；
- 重启提示；
- Managed Policy；
- 诊断抽屉。

### P0-2 常规与权限

- 删除重复审批和 Sandbox 控件；
- 统一执行模式；
- 权限高级规则；
- 临时授权和审批记录基础。

### P0-3 模型与密钥

- 服务商、模型、路由、密钥四页签；
- 连接向导；
- 模型目录；
- 健康检查；
- 高级 TOML。

### P0-4 MCP

- 连接向导；
- OAuth 状态；
- Tool / Resource 管理；
- 健康检查和诊断。

### P0-5 Skills

- 管理中心；
- 作用域；
- 权限预览；
- 测试、编辑和更新。

### P0-6 通知

- 应用内和系统通知；
- 任务事件；
- 勿扰和通知历史。

### P1

外观、快捷键、插件、Hooks、机器人、Harmony 工具链和知识库。

### P2

数据、遥测、更新、诊断、版本、许可证和网络代理。

### P3

Profile、同步、企业策略、实验功能和跨设备治理。

## 11. 迁移策略

1. 建立 Schema 和旧字段映射，不立即删除旧页面；
2. 读取旧 DesktopUserSettings、Runtime config 和 providers.toml，生成 Effective Value；
3. 先迁移常规、模型、权限、MCP、Skills；
4. 旧页面暂时保留为只读或高级入口；
5. 验证新旧值一致后删除重复字段；
6. 每次迁移生成备份、报告和回滚入口；
7. 配置格式兼容至少一个上一稳定版本。

## 12. 总体验收标准

- 搜索可直接定位具体字段；
- 可查看最终值、来源和覆盖链；
- 可移除当前层覆盖；
- 简单设置即时保存并可撤销；
- 复杂设置有 Dirty State、差异和显式保存；
- 需重启设置明确显示范围；
- 普通模式不暴露内部 RPC、TOML 和 Secret Ref；
- Provider、MCP、Bot 和工具链可测试；
- 危险操作展示影响并记录审计；
- 常规与权限不再重复；
- 大列表支持虚拟化、搜索和筛选；
- 浅色、深色、高 DPI、键盘和屏幕阅读器通过；
- 配置迁移失败可回滚；
- 所有用户状态优先使用中文，内部英文术语只在必要处保留。

## 13. 当前代码审计范围

- `apps/hcode-desktop/src/features/settings/SettingsCenter.tsx`；
- `apps/hcode-desktop/src/features/settings/settingsCatalog.ts`；
- `apps/hcode-desktop/src/features/settings/SettingsPage.tsx`；
- `apps/hcode-desktop/src/features/settings/desktopSettings.ts`；
- `apps/hcode-desktop/src/features/settings/pages/GeneralAppearanceSettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/KeyboardSecuritySettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/ModelProviderSettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/ProviderModelIntelligence.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/McpManagementSettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/PluginsSettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/SkillsSettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/BotManagementSettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/HooksManagementSettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/DataPrivacyUpdateSettings.tsx`；
- `apps/hcode-desktop/src/features/settings/pages/HCodeRuntimeSettingsPanels.tsx`。

## 14. 提交信息规范

本分支及后续设置中心开发提交统一使用：

```text
<英文类型>(settings): <中文说明>（可选英文补充）
```

示例：

```text
feat(settings): 建立设置 Schema 与作用域模型
fix(settings): 修复项目覆盖值来源显示错误
refactor(settings): 拆分模型、路由和密钥页面
style(settings): 优化设置导航宽度与信息密度
 test(settings): 增加设置保存和迁移测试
 docs(settings): 更新设置中心开发台账
```

提交标题必须让中文读者能够直接理解本次改动，不允许只写模糊英文标题，例如 `update settings`、`fix ui` 或 `misc changes`。
