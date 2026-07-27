export type HarmonyToolReportModel = {
  tool: string;
  status: string;
  candidateCommands: string[];
  detected?: { resolvedPath?: string | null } | null;
};

export const HARMONY_TOOL_METADATA: Record<string, { label: string; purpose: string; required: boolean }> = {
  hvigor: { label: "Hvigor", purpose: "构建、清理和执行 Harmony 工程任务", required: true },
  ohpm: { label: "OHPM", purpose: "安装和管理 OpenHarmony 项目依赖", required: true },
  hdc: { label: "HDC", purpose: "连接设备、安装应用并启动 Ability", required: true },
  hilog: { label: "HiLog", purpose: "读取设备与应用运行日志", required: false },
};

export function harmonyToolMetadata(tool: string) {
  return HARMONY_TOOL_METADATA[tool] ?? { label: tool, purpose: "Harmony 开发工具", required: false };
}

export function harmonyToolchainHealth(reports: HarmonyToolReportModel[]) {
  const requiredReports = reports.filter((report) => harmonyToolMetadata(report.tool).required);
  const available = reports.filter((report) => report.status === "available").length;
  const requiredAvailable = requiredReports.filter((report) => report.status === "available").length;
  return {
    total: reports.length,
    available,
    missing: reports.length - available,
    requiredReady: requiredReports.length > 0 && requiredAvailable === requiredReports.length,
    percent: reports.length ? Math.round((available / reports.length) * 100) : 0,
  };
}

export function docsIndexStatus(documentCount: number | null | undefined, sourceCommit: string | null | undefined) {
  if (!documentCount) return { id: "missing" as const, label: "未建立索引", healthy: false };
  if (!sourceCommit) return { id: "partial" as const, label: "索引来源不完整", healthy: false };
  return { id: "ready" as const, label: "索引已就绪", healthy: true };
}
