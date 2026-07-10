import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { selectBotPlatformStats } from "../bots/botIntegrationModels";
import { desktopRuntimeSummary, runtimeInstallHint, runtimeManifestLabel } from "../hcode/desktopRuntimeLabels";
import {
  selectCacheHitPercent,
  selectContextLeftPercent,
} from "../threads/threadSelectors";
import { selectThreadActivityStats } from "../threads/threadActivityStats";
import { formatCount } from "../workspacePages/shared";

export function StatusBar({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const desktopRuntime = runtime.connection.desktopRuntime;
  const runtimeInstall = runtimeInstallHint(desktopRuntime);
  const pluginCount = runtime.plugins?.marketplaces.reduce(
    (total, marketplace) => total + marketplace.plugins.length,
    0,
  ) ?? 0;
  const skillCount = runtime.skills?.data.reduce(
    (total, entry) => total + entry.skills.length,
    0,
  ) ?? 0;
  const activityStats = selectThreadActivityStats(thread, runtime.pendingApprovals);
  const availableTools = runtime.hcodeSettings?.toolchainReports.filter(
    (report) => report.status === "available",
  ).length ?? 0;
  const totalTools = runtime.hcodeSettings?.toolchainReports.length ?? 0;
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);
  const goal = runtime.selectedThreadGoal;
  const lifetimeTokens = runtime.accountUsage?.summary.lifetimeTokens;
  const sandbox = runtime.windowsSandboxReadiness?.status;
  const providerLabel = runtime.config?.config.model
    ?? runtime.config?.config.model_provider
    ?? thread?.modelProvider
    ?? "未配置 Provider";
  const runtimeLabel = desktopRuntime
    ? desktopRuntimeSummary(desktopRuntime)
    : runtime.connection.url;
  const manifestLabel = desktopRuntime ? runtimeManifestLabel(desktopRuntime) : "manifest --";
  const costLabel = thread && thread.usage.totalCostUsd > 0
    ? `$${thread.usage.totalCostUsd.toFixed(3)}`
    : "--";

  return (
    <footer className="status-bar" role="contentinfo" aria-label="HCode 状态栏">
      <span title={runtime.connection.errorMessage ?? runtime.connection.url}>{runtime.connection.status}</span>
      {runtime.lastActionError ? <span className="status-error">{runtime.lastActionError}</span> : null}
      <span title={desktopRuntime?.runtimeCommand ?? runtime.connection.userAgent ?? undefined}>{runtimeLabel}</span>
      <span title={desktopRuntime?.runtimeManifestPath}>{manifestLabel}</span>
      {runtimeInstall ? <span className="status-error" title={runtimeInstall.command}>Runtime 未完整安装</span> : null}
      <span title={providerLabel}>{providerLabel}</span>
      <span>{thread?.status ?? "空闲"}</span>
      <span>{runtime.threadList?.data.length ?? 0} 线程</span>
      <span>{activityStats.approvalCount} 审批</span>
      <span>{activityStats.toolActivityCount} 工具调用</span>
      <span>{activityStats.traceCount} trace</span>
      <span>{runtime.mcpServers?.data.length ?? 0} MCP</span>
      <span>{skillCount} Skills</span>
      <span>{pluginCount} Plugins</span>
      <span>HCode providers {runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0}</span>
      <span>Bot {botStats.readyPlatforms}/{botStats.totalPlatforms}</span>
      <span>Tools {availableTools}/{totalTools}</span>
      <span>Goal {goal?.status ?? "--"}</span>
      <span>Goal tokens {goal ? `${goal.tokensUsed}/${goal.tokenBudget ?? "--"}` : "--"}</span>
      <span>Sandbox {sandbox ?? "--"}</span>
      <span>Lifetime {lifetimeTokens ? formatCount(lifetimeTokens) : "--"}</span>
      <span>Context {thread ? `${selectContextLeftPercent(thread)}%` : "--"}</span>
      <span>Cache {thread ? `${selectCacheHitPercent(thread)}%` : "--"}</span>
      <span>Cost {costLabel}</span>
    </footer>
  );
}
