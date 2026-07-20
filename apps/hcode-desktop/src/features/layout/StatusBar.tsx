import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { runtimeInstallHint } from "../hcode/desktopRuntimeLabels";
import { selectContextLeftPercent } from "../threads/threadSelectors";

export function StatusBar({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const desktopRuntime = runtime.connection.desktopRuntime;
  const runtimeInstall = runtimeInstallHint(desktopRuntime);
  const availableTools = runtime.hcodeSettings?.toolchainReports.filter(
    (report) => report.status === "available",
  ).length ?? 0;
  const totalTools = runtime.hcodeSettings?.toolchainReports.length ?? 0;
  const providerLabel = runtime.config?.config.model
    ?? runtime.config?.config.model_provider
    ?? thread?.modelProvider
    ?? "未配置 Provider";

  return (
    <div className="status-bar">
      <span className={`connection-state connection-${runtime.connection.status}`} title={runtime.connection.errorMessage ?? runtime.connection.url}>
        {runtime.connection.status === "connected" ? "已连接" : runtime.connection.status === "connecting" ? "连接中" : "连接失败"}
      </span>
      {runtime.lastActionError ? <span className="status-error">{runtime.lastActionError}</span> : null}
      {runtimeInstall ? <span className="status-error" title={runtimeInstall.command}>Runtime 未完整安装</span> : null}
      <span className="status-provider" title={providerLabel}>{providerLabel}</span>
      {thread ? <span>{thread.status === "active" ? "正在工作" : "空闲"}</span> : null}
      {runtime.pendingApprovals.length > 0 ? <span className="status-attention">{runtime.pendingApprovals.length} 个待审批</span> : null}
      {totalTools > 0 && availableTools < totalTools ? <span className="status-attention">Harmony 工具 {availableTools}/{totalTools}</span> : null}
      {thread ? <span className="status-context">上下文剩余 {selectContextLeftPercent(thread)}%</span> : null}
    </div>
  );
}
