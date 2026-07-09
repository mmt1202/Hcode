import type { SettingsSectionDefinition } from "./settingsTypes";

export const settingsSections: SettingsSectionDefinition[] = [
  {
    id: "personal",
    label: "个人",
    pages: [
      { id: "general", label: "常规", description: "工作模式、默认权限、Shell、语言和导入入口。" },
      { id: "appearance", label: "外观", description: "主题、字体、缩放、密度和状态栏显示项。" },
      { id: "profile", label: "配置", description: "用户配置、项目配置和生效来源。" },
      { id: "personalization", label: "个性化", description: "空状态、引导和个人偏好。" },
      { id: "keyboard", label: "键盘快捷键", description: "命令面板、发送、审批和面板切换快捷键。" },
    ],
  },
  {
    id: "integrations",
    label: "集成",
    pages: [
      { id: "mcp", label: "MCP 服务器", description: "MCP server、transport、OAuth、工具和资源。" },
      { id: "browser", label: "浏览器", description: "浏览器控制开关和权限。" },
      { id: "computer", label: "电脑操控", description: "Windows 应用控制权限和关联工具状态。" },
      { id: "plugins", label: "插件", description: "已安装插件、可用插件、dry-run 和 plugin doctor。" },
      { id: "bots", label: "机器人接入", description: "QQ、微信、飞书/Lark、队列、审批和 pairing 设置。" },
    ],
  },
  {
    id: "coding",
    label: "编码",
    pages: [
      { id: "models", label: "模型与 Provider", description: "HCode provider、模型策略、base URL、reasoning 和余额检测。" },
      { id: "secrets", label: "密钥与安全", description: "secret ref、env key、污染检查和明文 key 禁止策略。" },
      { id: "permissions", label: "权限与审批", description: "审批模式、permission profiles、文件系统和网络权限。" },
      { id: "contextCost", label: "上下文与成本", description: "上下文窗口、token、缓存命中、费用和工具调用统计。" },
      { id: "git", label: "Git", description: "分支、diff、提交前 review、GitHub CLI 和 CI 状态。" },
      { id: "environment", label: "环境", description: "Windows、WSL、远程环境和工具链路径。" },
      { id: "worktrees", label: "工作树", description: "线程与 worktree 关联、新建和清理策略。" },
      { id: "hooks", label: "Hooks", description: "user/project hooks、trust、pre/post tool use。" },
    ],
  },
  {
    id: "hcode",
    label: "HCode",
    pages: [
      { id: "harmony", label: "Harmony 工具链", description: "DevEco、hvigor、ohpm、hdc、hilog 检测和诊断。" },
      { id: "openharmonyDocs", label: "OpenHarmony 文档", description: "Gitee docs 源、本地 clone、索引和搜索。" },
      { id: "skills", label: "Skills", description: "Codex skills、HCode skills、scope 和推荐。" },
      { id: "memory", label: "知识与记忆", description: "用户记忆、项目记忆、knowledge index 和引用可见性。" },
      { id: "migration", label: "迁移复刻", description: "源项目识别、页面/API/资源映射和生成策略。" },
      { id: "appgallery", label: "AppGallery", description: "上架检查、质量规则和发布准备。" },
    ],
  },
  {
    id: "archive",
    label: "归档",
    pages: [
      { id: "archived", label: "已归档对话", description: "归档线程、恢复和清理。" },
      { id: "data", label: "数据导入导出", description: "对话、记忆、配置和其他 AI 应用导入。" },
      { id: "diagnostics", label: "日志和诊断", description: "日志导出、诊断报告和 app-server 状态。" },
    ],
  },
  {
    id: "about",
    label: "关于",
    pages: [
      { id: "updates", label: "更新", description: "版本检查和更新通道。" },
      { id: "licenses", label: "许可证", description: "许可证和第三方声明。" },
      { id: "version", label: "版本", description: "客户端、app-server、Codex core 和 HCode 组件版本。" },
      { id: "telemetry", label: "遥测", description: "聚合质量指标和遥测开关。" },
    ],
  },
];
