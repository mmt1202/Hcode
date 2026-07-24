import type { SettingsSectionDefinition } from "./settingsTypes";

export const settingsSections: SettingsSectionDefinition[] = [
  {
    id: "personal",
    label: "个人",
    pages: [
      { id: "general", label: "常规", description: "语言、默认工作区、Shell、启动行为和任务安全默认值。" },
      { id: "appearance", label: "外观", description: "主题、字体、字号、缩放、密度和状态栏。" },
      { id: "keyboard", label: "键盘快捷键", description: "录制、保存、恢复并检查全局快捷键冲突。" },
      { id: "notifications", label: "通知", description: "任务状态、审批、目标、集成和更新的系统通知与勿扰时间。" },
    ],
  },
  {
    id: "coding",
    label: "编码与安全",
    pages: [
      { id: "models", label: "模型与密钥", description: "Provider、模型路由、API Key、Secret 状态和兼容引用。" },
      { id: "permissions", label: "权限与审批", description: "审批模式、Sandbox、网络和可写目录边界。" },
    ],
  },
  {
    id: "integrations",
    label: "集成",
    pages: [
      { id: "mcp", label: "MCP 服务器", description: "新增、编辑、删除、启停、重载和 OAuth。" },
      { id: "plugins", label: "插件", description: "Marketplace、插件安装、卸载、升级和详情。" },
      { id: "bots", label: "机器人接入", description: "QQ、微信、飞书连接、Token、Pairing 和 Gateway 控制。" },
      { id: "hooks", label: "Hooks", description: "项目 Hook 新增、编辑、删除、启停和 Runtime 状态。" },
    ],
  },
  {
    id: "hcode",
    label: "HCode",
    pages: [
      { id: "harmony", label: "Harmony 工具链", description: "DevEco、hvigor、ohpm、hdc、hilog 路径和项目识别。" },
      { id: "openharmonyDocs", label: "OpenHarmony 文档", description: "文档源、索引状态和搜索。" },
      { id: "skills", label: "Skills", description: "技能启停、额外根目录和推荐状态。" },
    ],
  },
  {
    id: "privacy",
    label: "数据与隐私",
    pages: [
      { id: "data", label: "数据导出与清理", description: "对话、配置、Memory 全量导出和缓存清理。" },
      { id: "telemetry", label: "遥测", description: "聚合错误、性能和用量数据的明确开关。" },
    ],
  },
  {
    id: "about",
    label: "关于",
    pages: [
      { id: "updates", label: "更新", description: "更新通道、HTTPS 清单、下载校验、升级检查点和安装。" },
      { id: "licenses", label: "许可证", description: "许可证、第三方组件和分发声明。" },
      { id: "version", label: "版本", description: "客户端、App-server、Runtime 和组件版本。" },
    ],
  },
];
