import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { selectBotPlatformStats } from "../bots/botIntegrationModels";
import { SettingsDataList } from "../settings/pages/SettingsDataList";
import { selectCacheHitPercent, selectContextLeftPercent } from "../threads/threadSelectors";
import { formatCount } from "./shared";

function selectWorkspacePath(runtime: AppServerRuntimeController) {
  return runtime.selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
}

export function UsagePage({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const usage = thread?.usage ?? null;
  const providerCount = runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0;
  const skillsCount = runtime.skills?.data.reduce((total, entry) => total + entry.skills.length, 0) ?? 0;
  const pluginsCount = runtime.plugins?.marketplaces.reduce((total, marketplace) => total + marketplace.plugins.length, 0) ?? 0;
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);
  const workspacePath = selectWorkspacePath(runtime);
  const primaryRateLimit = runtime.accountRateLimits?.rateLimits.primary ?? null;
  const [refreshState, setRefreshState] = useState<string | null>(null);

  async function refreshUsage() {
    setRefreshState("正在刷新统计...");
    try {
      await Promise.all([
        runtime.refreshAccountState(),
        runtime.refreshCapabilityState(),
        workspacePath
          ? runtime.readGitDiffToRemote({ cwd: workspacePath })
          : Promise.resolve(),
      ]);
      setRefreshState("统计已刷新");
    } catch (error) {
      setRefreshState(error instanceof Error ? error.message : "统计刷新失败");
    }
  }

  return (
    <div className="workspace-page usage-page">
      <header className="workspace-page-header">
        <div>
          <h2>运行统计</h2>
          <p>显示当前任务的真实 token 用量、缓存命中、上下文余量和 HCode 运行状态。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{thread?.title ?? "未选择任务"}</span>
          {refreshState ? <span className="settings-state-pill">{refreshState}</span> : null}
          <button type="button" className="workspace-action-button" onClick={() => void refreshUsage()}>
            刷新统计
          </button>
        </div>
      </header>

      <section className="workspace-metric-grid">
        <div>
          <span>Context left</span>
          <strong>{thread ? `${selectContextLeftPercent(thread)}%` : "--"}</strong>
        </div>
        <div>
          <span>Prompt</span>
          <strong>{usage ? formatCount(usage.promptTokens) : "--"}</strong>
        </div>
        <div>
          <span>Cache hit</span>
          <strong>{thread ? `${selectCacheHitPercent(thread)}%` : "--"}</strong>
        </div>
        <div>
          <span>额度使用</span>
          <strong>{primaryRateLimit ? `${Math.round(primaryRateLimit.usedPercent)}%` : "--"}</strong>
        </div>
      </section>

      <SettingsDataList
        title="Usage breakdown"
        emptyLabel="当前没有任务用量数据。"
        items={usage && thread ? [
          {
            id: "prompt",
            label: "Prompt / Completion / Reasoning",
            meta: `${formatCount(usage.promptTokens)} / ${formatCount(usage.completionTokens)} / ${formatCount(usage.reasoningTokens)}`,
            status: `${formatCount(usage.contextWindow)} window`,
            badges: ["thread usage"],
          },
          {
            id: "cache",
            label: "Cache read / write",
            meta: `${formatCount(usage.cacheReadTokens)} / ${formatCount(usage.cacheWriteTokens)}`,
            status: `${selectCacheHitPercent(thread)}% hit`,
            badges: ["cache"],
          },
          {
            id: "surface",
            label: "HCode surface counts",
            meta: `${providerCount} providers · ${skillsCount} skills · ${pluginsCount} plugins`,
            status: runtime.connection.status,
            badges: ["runtime"],
          },
        ] : []}
      />

      <SettingsDataList
        title="Runtime sources"
        emptyLabel="当前没有 runtime 来源。"
        items={[
          {
            id: "thread-usage",
            label: "任务 token 用量",
            meta: thread ? `${formatCount(usage?.promptTokens ?? 0)} prompt tokens` : "未选择任务",
            status: thread ? "connected" : "empty",
            badges: ["app-server"],
          },
          {
            id: "provider",
            label: "Provider settings",
            meta: runtime.providerConfig?.exists ? `${providerCount} configured providers` : "providers.toml 未配置",
            status: runtime.providerConfig?.valid ? "有效" : "未配置",
            badges: ["hcodeProvider"],
          },
          {
            id: "bot",
            label: "Bot readiness",
            meta: runtime.botStatus ? `${botStats.readyPlatforms}/${botStats.totalPlatforms} 已就绪 · ${botStats.configuredCredentials}/${botStats.totalPlatforms} 凭证` : "未读取 Bot 状态",
            status: runtime.botStatus?.valid ? "有效" : "未配置",
            badges: ["hcodeBot"],
          },
          {
            id: "git",
            label: "Git diff source",
            meta: runtime.gitDiffToRemote?.sha ?? "未读取 git diff",
            status: runtime.gitDiffToRemote ? `${runtime.gitDiffToRemote.diff.split("\n").length} lines` : "未读取",
            badges: ["gitDiffToRemote"],
          },
        ]}
      />

      <SettingsDataList
        title="账户用量"
        emptyLabel="当前账号或 Provider 没有返回 account/usage/read 数据。"
        items={runtime.accountUsage ? [
          {
            id: "account-lifetime",
            label: "累计 token",
            meta: runtime.accountUsage.summary.lifetimeTokens === null
              ? "未返回"
              : formatCount(runtime.accountUsage.summary.lifetimeTokens),
            status: runtime.accountUsage.summary.currentStreakDays === null
              ? "--"
              : `${formatCount(runtime.accountUsage.summary.currentStreakDays)} 天连续使用`,
            details: [
              `单日峰值: ${runtime.accountUsage.summary.peakDailyTokens === null ? "--" : formatCount(runtime.accountUsage.summary.peakDailyTokens)}`,
              `最长 turn: ${runtime.accountUsage.summary.longestRunningTurnSec === null ? "--" : `${formatCount(runtime.accountUsage.summary.longestRunningTurnSec)} 秒`}`,
            ],
            badges: ["account/usage/read"],
          },
          ...(runtime.accountUsage.dailyUsageBuckets ?? []).slice(-14).reverse().map((bucket) => ({
            id: `daily:${bucket.startDate}`,
            label: bucket.startDate,
            meta: `${formatCount(bucket.tokens)} tokens`,
            status: "daily",
            badges: ["usage"],
          })),
        ] : []}
      />

      <SettingsDataList
        title="账户额度"
        emptyLabel="当前账号或 Provider 没有返回 account/rateLimits/read 数据。"
        items={runtime.accountRateLimits ? Object.entries(
          runtime.accountRateLimits.rateLimitsByLimitId ?? { default: runtime.accountRateLimits.rateLimits },
        ).flatMap(([limitId, snapshot]) => snapshot ? [
          {
            id: `rate:${limitId}`,
            label: snapshot.limitName ?? limitId,
            meta: snapshot.primary
              ? `${Math.round(snapshot.primary.usedPercent)}% 已使用`
              : "未返回主额度窗口",
            status: snapshot.rateLimitReachedType ?? "available",
            details: [
              snapshot.primary?.resetsAt ? `主额度重置: ${new Date(snapshot.primary.resetsAt * 1000).toLocaleString()}` : "主额度重置: --",
              snapshot.secondary ? `次级额度: ${Math.round(snapshot.secondary.usedPercent)}%` : "次级额度: --",
              snapshot.credits ? `Credits: ${snapshot.credits.balance ?? "--"}` : "Credits: --",
            ],
            badges: [snapshot.planType ?? "account", "rate limit"],
          },
        ] : []) : []}
      />
    </div>
  );
}
