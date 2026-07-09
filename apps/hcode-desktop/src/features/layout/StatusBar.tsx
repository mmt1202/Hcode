import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import {
  selectCacheHitPercent,
  selectContextLeftPercent,
} from "../threads/threadSelectors";

export function StatusBar({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const pluginCount = runtime.plugins?.marketplaces.reduce(
    (total, marketplace) => total + marketplace.plugins.length,
    0,
  ) ?? 0;
  const skillCount = runtime.skills?.data.reduce(
    (total, entry) => total + entry.skills.length,
    0,
  ) ?? 0;
  const approvalCount = runtime.pendingApprovals.filter(
    (approval) => approval.threadId === thread?.threadId,
  ).length;
  const availableTools = runtime.hcodeSettings?.toolchainReports.filter(
    (report) => report.status === "available",
  ).length ?? 0;
  const totalTools = runtime.hcodeSettings?.toolchainReports.length ?? 0;

  return (
    <footer className="status-bar" role="contentinfo" aria-label="HCode 状态栏">
      <span>{runtime.connection.status}</span>
      {runtime.lastActionError ? <span className="status-error">{runtime.lastActionError}</span> : null}
      <span>{runtime.config?.config.model ?? runtime.config?.config.model_provider ?? thread?.modelProvider ?? "provider unknown"}</span>
      <span>{thread?.status ?? "idle"}</span>
      <span>{runtime.threadList?.data.length ?? 0} threads</span>
      <span>{approvalCount} approvals</span>
      <span>{runtime.mcpServers?.data.length ?? 0} MCP</span>
      <span>{skillCount} skills</span>
      <span>{pluginCount} plugins</span>
      <span>HCode providers {runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0}</span>
      <span>Bot {runtime.hcodeSettings?.botConnectionCount ?? runtime.botConfig?.connectionCount ?? 0}</span>
      <span>Tools {availableTools}/{totalTools}</span>
      <span>Context {thread ? selectContextLeftPercent(thread) : 0}%</span>
      <span>Cache {thread ? selectCacheHitPercent(thread) : 0}%</span>
    </footer>
  );
}
