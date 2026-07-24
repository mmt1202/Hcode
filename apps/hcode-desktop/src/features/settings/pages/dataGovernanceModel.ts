export type DataExportScope = "all" | "conversation" | "configuration" | "memory" | "diagnostics";

export type DataExportDefinition = {
  id: DataExportScope;
  label: string;
  description: string;
  requiresThread?: boolean;
  requiresWorkspace?: boolean;
  includes: string[];
  excludes: string[];
};

export const DATA_EXPORT_DEFINITIONS: DataExportDefinition[] = [
  {
    id: "all",
    label: "全部 HCode 数据",
    description: "导出设置、配置引用、任务和当前工作区 Memory。",
    includes: ["桌面设置", "Runtime 配置", "任务列表", "当前任务详情", "工作区 Memory"],
    excludes: ["Secret 真实值", "系统凭据", "未加载工作区的 Memory"],
  },
  {
    id: "conversation",
    label: "当前任务",
    description: "导出当前 Thread、Turns 和运行状态。",
    requiresThread: true,
    includes: ["任务元数据", "当前任务内容", "运行状态"],
    excludes: ["其他任务", "Secret 真实值"],
  },
  {
    id: "configuration",
    label: "配置与引用",
    description: "导出桌面、Runtime、Provider、Bot 和 Secret 引用。",
    includes: ["桌面设置", "Runtime 配置", "Provider TOML", "Bot TOML", "Secret 引用"],
    excludes: ["Secret 真实值", "任务正文", "Memory"],
  },
  {
    id: "memory",
    label: "工作区 Memory",
    description: "导出当前工作区显式记忆，并再次执行脱敏。",
    requiresWorkspace: true,
    includes: ["工作区显式记忆", "Memory 元数据"],
    excludes: ["其他工作区", "Secret 真实值"],
  },
  {
    id: "diagnostics",
    label: "诊断包",
    description: "由桌面壳导出运行时、路径、错误和环境诊断。",
    includes: ["桌面运行信息", "Runtime 状态", "错误摘要", "环境信息"],
    excludes: ["Prompt 正文", "文件正文", "Secret 真实值"],
  },
];

export type TelemetryCategoryId = "errors" | "performance" | "usage";

export const TELEMETRY_CATEGORIES: Record<TelemetryCategoryId, {
  label: string;
  description: string;
  collected: string[];
  excluded: string[];
}> = {
  errors: {
    label: "错误与稳定性",
    description: "脱敏错误分类、崩溃计数和版本分布。",
    collected: ["错误 Scope", "错误类别", "客户端版本", "Runtime 版本", "发生次数"],
    excluded: ["错误正文", "Prompt", "文件内容", "命令输出"],
  },
  performance: {
    label: "性能区间",
    description: "启动、连接和工具调用的耗时区间。",
    collected: ["启动耗时区间", "连接耗时区间", "工具调用耗时区间"],
    excluded: ["命令文本", "工具参数", "工具输出", "完整路径"],
  },
  usage: {
    label: "功能用量",
    description: "功能调用次数、Token 聚合和缓存命中率。",
    collected: ["功能调用计数", "Token 聚合", "缓存命中率", "能力启用状态"],
    excluded: ["对话正文", "模型响应正文", "文件内容", "API Key"],
  },
};

export function availableExportDefinitions(hasThread: boolean, hasWorkspace: boolean) {
  return DATA_EXPORT_DEFINITIONS.map((definition) => ({
    ...definition,
    available: (!definition.requiresThread || hasThread) && (!definition.requiresWorkspace || hasWorkspace),
  }));
}

export function telemetryEnabledCount(settings: { enabled: boolean; errorReports: boolean; performance: boolean; usage: boolean }) {
  if (!settings.enabled) return 0;
  return [settings.errorReports, settings.performance, settings.usage].filter(Boolean).length;
}
