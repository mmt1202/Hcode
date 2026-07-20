# HCode Desktop 当前实现与成熟功能迁移状态

更新时间：2026-07-15

> 架构纠偏说明：正式 HCode Desktop 保持 `codex-rs/apps/hcode-desktop`。当前直接从 `Agentcode/` 迁移成熟客户端功能，并适配现有 HCode app-server Runtime；不建立第二客户端工程。

## 0. 当前架构状态

- 客户端主体：`codex-rs/apps/hcode-desktop`。
- 唯一 Core：HCode/Codex `codex-rs`。
- 通信层：现有 HCode app-server Runtime + 迁入组件 Controller。
- 交互参考：Reasonix；不迁入 Wails/Go Core。
- 迁移方式：从 AionUi、Reasonix、cdesktop 等直接复制成熟客户端功能到独立 Feature。
- 当前执行入口：`docs/superpowers/plans/2026-07-15-hcode-desktop-ui-rebuild-roadmap.md` 的 AUI-001。

## 1. 文档目的

本文档记录旧 HCode Desktop 客户端已经实际写入项目的功能、真实运行链路和可迁移资产。

本文档中的“已实现”必须区分原有简单实现和已迁入成熟功能；只有连接真实 Runtime 的功能才能计为完成。最终状态统一以 31、32、33 号需求文档为准。

## 2. 产品定位

现有客户端按以下目标继续开发：

- Electron 桌面壳
- HCode 自有品牌和 Provider Key 接入
- 复用 CodexCLI / app-server 的 Agent、线程、工具调用和审批能力
- 支持用户配置多个模型服务商
- 主界面采用 Codex 式工作台结构
- 右侧上下文、token、缓存命中率和费用统计参考 Reasonix
- HCode 增强能力包括 HarmonyOS 工具链、OpenHarmony 文档、迁移复刻、机器人接入和 HCode Provider 管理

新客户端仍不要求用户使用 Codex 账号登录；用户通过自己的模型 Provider 和安全 Secret 引用使用 HCode。

## 3. 当前客户端结构

### 3.1 Electron 主进程

实现位置：

- `apps/hcode-desktop/electron/main.ts`

当前包含：

- 单实例锁
- Electron 主窗口创建
- Windows 窗口最小化、最大化、关闭
- HCode 协议 `hcode://` 注册
- `.hcode` 文件关联
- 工作区目录选择
- 原生通知
- 菜单栏
- app-server 子进程管理
- runtime manifest 读取
- runtime 路径和平台信息读取
- 深链接和工作区文件打开事件
- renderer 导航保护
- 本地 app-server WebSocket Origin 处理

### 3.2 Preload Bridge

实现文件：

- `apps/hcode-desktop/electron/preload.cts`

当前向 renderer 暴露：

- app-server WebSocket 地址
- Electron runtime 信息
- 工作区目录选择
- 窗口控制
- 原生通知
- 深链接事件
- `.hcode` 文件事件
- 菜单命令事件

Preload 已改为 CommonJS 输出 `preload.cjs`，避免 Electron sandbox preload 因 ESM 入口导致 bridge 不执行。

### 3.3 Renderer

主要入口：

- `apps/hcode-desktop/src/App.tsx`
- `apps/hcode-desktop/src/features/layout/AppShell.tsx`
- `apps/hcode-desktop/src/features/layout/ThreadList.tsx`
- `apps/hcode-desktop/src/features/layout/Inspector.tsx`
- `apps/hcode-desktop/src/features/settings/SettingsCenter.tsx`

当前界面包含：

- 左侧功能导航
- 工作区标题和当前 Provider 信息
- 线程列表
- 新建线程入口
- 线程搜索
- 归档线程入口
- 中间对话工作区
- 底部 Composer 输入区
- 右侧上下文与成本 Inspector
- 底部运行状态栏
- 完整设置中心

## 4. 真实 app-server 链路

### 4.1 启动方式

桌面端启动时会根据运行环境寻找 HCode CLI：

1. `HCODE_CLI`
2. 已打包的内置 HCode runtime
3. 开发环境 runtime
4. 系统 PATH 中的 `hcode`

然后启动：

```text
hcode.exe app-server --listen ws://127.0.0.1:4222
```

启动后主进程会等待本地 TCP 端口就绪，再创建 renderer。

### 4.2 Renderer 连接方式

renderer 通过 WebSocket 连接：

```text
ws://127.0.0.1:4222
```

连接后执行：

- `initialize`
- `initialized`
- `thread/list`
- `config/read`
- `model/list`
- `skills/list`
- `plugin/list`
- `mcpServerStatus/list`
- `hcodeProvider/config/read`
- `hcodeProvider/defaults/list`
- `hcodeSettings/read`
- `hcodeTools/detect`
- `gitDiffToRemote`
- 其他 HCode 和 Codex app-server RPC

### 4.3 WebSocket Origin 修复

Electron 的 `file://` renderer 默认发送 `Origin: file://`，当前 app-server 会对该 Origin 返回 `403`。

桌面主进程已对本地 app-server WebSocket 请求移除 Origin header，避免浏览器 renderer 连接失败。

## 5. 已验证的真实数据

在打包后的桌面目录运行验证时，已确认：

- `window.hcodeDesktop` 正常注入
- Electron runtime 信息真实返回
- `appServerManaged: true`
- 内置 `hcode.exe` 存在
- 内置 `codex.exe` 存在
- app-server PID 正常返回
- `ws://127.0.0.1:4222` 正常监听
- app-server 状态为 `connected`
- 真实 Provider 配置读取成功
- 真实 Provider defaults 返回 22 个配置
- 真实模型列表返回
- 真实 Skills 返回 20 个
- Harmony 工具链检测返回真实结果
- Git diff 返回真实结果
- 全局搜索返回真实结果
- 设置中心读取真实 Provider、Base URL、模型策略和 Key 状态

当前默认工作区验证路径为：

```text
D:\Hcode
```

## 6. Provider 与 API Key

实现位置：

- `apps/hcode-desktop/src/features/settings/ProviderOnboarding.tsx`
- `apps/hcode-desktop/src/features/settings/pages/ModelProviderSettings.tsx`
- `apps/hcode-desktop/src/features/settings/pages/SecretsSettings.tsx`

当前支持：

- 首次启动 Provider 接入
- Provider preset 选择
- Base URL
- 默认模型
- API Key 输入
- HCode 本机 secret 保存
- Provider TOML 保存
- Provider 配置校验
- Provider 默认路由写入
- `model_provider = "hcode:<providerId>"`
- 默认模型写入
- Provider 推荐
- Provider 状态显示
- Secret 配置状态显示

首次接入不使用 Codex 账号登录。

## 7. 工作区和线程

当前已实现：

- 工作区目录选择
- 最近工作区记录
- 工作区切换
- 线程关联工作目录
- 线程列表
- 线程分页加载
- 归档线程读取
- 线程打开
- 新建线程
- 线程重命名
- 线程目标设置
- 线程目标清除
- 线程上下文压缩
- 线程 Fork
- 线程 Resume
- 线程 Interrupt
- 线程 Archive
- 线程 Delete
- 线程 Shell Command

工作区状态优先级：

1. 当前线程 `cwd`
2. 当前 runtime `workspaceRoot`
3. HCode 工具链工作区
4. 用户选择的最近工作区

`codexHome` 只用于配置目录和 runtime 信息展示，不作为项目工作区伪造使用。

## 8. 主交互和输入区

当前 Composer 支持：

- 任务文本输入
- 发送任务
- `/skills` 入口
- `@ files` 入口
- MCP tools 入口
- `@docs` 入口
- agent 模式
- Provider 显示
- token 状态
- 缓存命中率
- 费用显示
- 附件入口

当前主界面还提供：

- 线程操作栏
- Goal 状态和预算
- Shell 命令输入
- 运行状态刷新
- Inspector 显示/隐藏
- 全局搜索
- 设置入口

## 9. 右侧 Inspector 和统计

当前已实现真实数据显示：

- 上下文窗口
- 输入 token
- 输出 token
- 缓存命中率
- 费用
- 当前线程
- 工作区
- Goal
- 审批数量
- 工具运行数量
- Trace 数量
- app-server 状态
- runtime binary
- manifest
- Provider 数量
- Secrets 数量
- MCP server 数量
- Skills 数量
- Plugins 数量
- Bot 状态
- Git diff 状态
- Windows sandbox 状态
- 深链接
- `.hcode` 文件入口

Reasonix 增强项已经迁移到：

- 右侧上下文和成本面板
- token 统计
- 缓存命中率
- 费用
- 底部状态栏
- Provider 管理
- Bot 接入状态

## 10. 设置中心

设置中心已经按正式产品结构组织，不是单页 Demo。

### 个人

- 常规
- 外观
- 配置
- 个性化
- 键盘快捷键

### 集成

- MCP 服务器
- 浏览器
- 电脑操控
- 插件
- 机器人接入

### 编码

- 模型与 Provider
- 密钥与安全
- 权限与审批
- 上下文与成本
- Git
- 环境
- 工作区
- Hooks

### HCode

- Harmony 工具链
- OpenHarmony 文档
- Skills
- 知识与记忆
- 迁移复刻
- AppGallery

### 归档

- 已归档对话
- 数据导入导出
- 日志和诊断

### 关于

- 更新
- 许可证
- 版本
- 遥测

## 11. HCode 专项能力

当前已接入的 HCode app-server 能力包括：

- Provider defaults
- Provider config read/write/validate
- HCode secrets
- Harmony 工具链检测
- HCode 工具命令生成
- HCode 工具链诊断
- OpenHarmony docs summary/search
- HCode project analyze
- HCode migration plan
- HCode migration generate
- HCode bot config/status/control
- HCode diagnostics summarize
- 外部 AI 应用配置检测与导入
- Skills 配置
- MCP 管理
- Plugin 管理
- Hooks
- Permission profiles
- Windows sandbox readiness

## 12. 桌面交互规范当前状态

已实现：

- Windows 自定义窗口控制
- 原生 Electron 窗口最小化
- 原生 Electron 窗口最大化/还原
- 原生 Electron 窗口关闭
- 桌面协议注册
- `.hcode` 文件关联
- 桌面通知
- Electron 菜单命令

仍需继续完善：

- Windows 自定义窗口按钮需要调整到标题栏右上角
- macOS 应使用原生 traffic lights，不显示 Windows 风格自定义按钮
- 标题栏需要进一步拆分拖拽区域和控制区域
- 标题栏和窗口控制需要在不同 DPI 和窄窗口下自适应
- 设置窗口和主工作区需要统一窗口控制布局

## 13. 自适应布局当前状态

当前已经存在响应式断点：

- `1120px`
- `760px`

已覆盖：

- 隐藏 Inspector
- 隐藏左侧线程列表
- 单列工作区
- 移动端 Composer
- 设置中心单列布局
- 工作区操作栏换行

仍需继续完善：

- Windows 桌面窗口不同尺寸下标题栏按钮位置
- 中等宽度下 Workspace header 信息密度
- 右侧 Inspector 展开/收起后的布局稳定性
- 设置中心侧栏和内容区域的滚动关系
- 高 DPI 下输入框、按钮和状态栏尺寸

## 14. 打包与安装

打包配置：

- `apps/hcode-desktop/package.json`
- `apps/hcode-desktop/electron-builder.config.cjs`
- `apps/hcode-desktop/scripts/stage-hcode-runtime.mjs`
- `apps/hcode-desktop/scripts/build-hcode-runtime.mjs`
- `apps/hcode-desktop/scripts/verify-hcode-runtime.mjs`

当前支持的打包目标配置：

- Windows x64
- Windows arm64
- macOS x64
- macOS arm64
- Linux x64
- Linux arm64

当前已成功生成 Windows x64 安装包：

```text
apps/hcode-desktop/release/HCode-0.1.4-win-x64.exe
```

安装包内包含：

- Electron 桌面壳
- renderer
- preload
- `hcode.exe`
- `codex.exe`
- runtime manifest
- HCode 品牌资源

当前打包使用 debug profile runtime，因为 Windows 环境下 release runtime 编译会受到 V8 构建 symlink 权限限制。

## 15. 当前已知问题

### 15.1 Codex 账号统计调用仍需清理

部分默认加载逻辑仍会读取：

- `account/usage/read`
- `account/rateLimits/read`

这些接口依赖 Codex 账号认证，与 HCode 的 Provider Key 产品定位不一致。

后续应改为：

- 默认使用 thread token usage
- 使用 Provider 返回的费用信息
- 使用 HCode 自己的统计接口
- 没有 Provider 账单时显示“费用不可用”
- 不因 Codex 账号缺失显示错误

### 15.2 OpenHarmony docs 索引数据格式

当前某些环境下会出现：

```text
invalid HCode docs index JSON
```

需要确保 `hcodeDocs/index/summary` 读取的索引文件路径、格式和安装包资源一致。

### 15.3 Harmony 工具链依赖本机安装

当前工具链检测是真实检测，不是 mock。

如果用户本机没有安装：

- hvigor
- ohpm
- hdc
- hilog

界面会显示未发现，这是环境状态，不是静态错误。

### 15.4 Provider Key 需要用户配置

没有用户配置 Provider Key 时：

- Provider 配置可能存在
- Provider 数量可以返回
- 真实线程仍无法访问上游模型

首次接入页需要用户完成 Provider Key 配置后才能执行真实模型任务。

## 16. 当前真实完成度判断

按当前代码和已执行的桌面运行验证：

- Electron 桌面壳：已实现
- renderer 桌面 UI：已实现
- preload bridge：已实现并已修复为 CommonJS
- app-server 自动启动：已实现
- app-server WebSocket 连接：已实现并已修复 Origin 403
- Provider/Key 接入：已实现
- Codex 式线程工作流：已实现主要链路
- 设置中心：已实现主要页面和真实数据读取
- Reasonix 统计增强：已实现主要展示
- MCP/Skills/Plugins：已接入真实 API
- Windows 打包：已实现并生成安装包
- macOS 原生窗口控制：仍需继续完善
- Windows 标题栏右上角控制：仍需继续调整
- Codex 账号依赖清理：仍需完成
- 最终跨平台安装验证：仍需完成

## 17. 当前最终结论

当前 HCode Desktop 已经不是 Web 预览或 mock Demo，核心桌面壳、真实 app-server、真实 HCode/Codex runtime、Provider 配置和主要 Codex 式交互已经存在并能运行。

但当前仍不能宣称所有产品细节已经达到最终成熟度。剩余重点是：

1. 清理 Codex 账号统计依赖
2. 完成 Windows 右上角窗口控制布局
3. 完成 macOS 原生窗口控制适配
4. 完成更严格的自适应布局调整
5. 修复 OpenHarmony docs 索引路径/格式问题
6. 完成真实 Provider Key 配置后的完整对话验收
7. 完成 Windows、macOS、Linux 安装包分别验证
