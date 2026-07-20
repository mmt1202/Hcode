import type { AppServerRuntimeState } from "../../app-server/runtimeTypes";

export interface ShellViewModel {
  connection: {
    kind: "connecting" | "connected" | "error";
    label: string;
  };
  currentTask: { id: string; title: string } | null;
  harmonyToolchainState: "available" | "unavailable" | "unknown";
  isTaskRunning: boolean;
  modelLabel: string;
  pendingApprovalCount: number;
  workspaceRoot: string | null;
}

const connectionLabels = {
  connected: "已连接",
  connecting: "正在连接",
  error: "连接异常",
} as const;

export function createShellViewModel(runtime: AppServerRuntimeState): ShellViewModel {
  const thread = runtime.selectedThread;
  const toolchainReports = runtime.hcodeSettings?.toolchainReports ?? [];

  return {
    connection: {
      kind: runtime.connection.status,
      label: connectionLabels[runtime.connection.status],
    },
    currentTask: thread
      ? {
          id: thread.threadId,
          title: thread.title,
        }
      : null,
    harmonyToolchainState:
      toolchainReports.length === 0
        ? "unknown"
        : toolchainReports.some((report) => report.status === "available")
          ? "available"
          : "unavailable",
    isTaskRunning: Boolean(thread?.activeTurnId),
    modelLabel:
      runtime.config?.config.model
      ?? thread?.modelProvider
      ?? runtime.config?.config.model_provider
      ?? "未配置 Provider",
    pendingApprovalCount: runtime.pendingApprovals.length,
    workspaceRoot:
      thread?.cwd
      ?? runtime.connection.workspaceRoot
      ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
      ?? null,
  };
}
