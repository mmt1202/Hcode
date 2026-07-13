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
  const [refreshState, setRefreshState] = useState<string | null>(null);

  async function refreshUsage() {
    setRefreshState("正在刷新统计...");
    try {
      await Promise.all([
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
          <p>显示 app-server 返回的真实线程 usage、缓存命中、上下文余量和 HCode runtime 状态。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{thread?.title ?? "未选择线程"}</span>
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
          <span>Provider bill</span>
          <strong>{usage && usage.totalCostUsd > 0 ? `$${usage.totalCostUsd.toFixed(3)}` : "--"}</strong>
        </div>
      </section>

      <SettingsDataList
        title="Usage breakdown"
        emptyLabel="当前没有真实线程 usage 数据。"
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
            label: "Thread token usage",
            meta: thread ? `${formatCount(usage?.promptTokens ?? 0)} prompt tokens` : "未选择线程",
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
    </div>
  );
}
