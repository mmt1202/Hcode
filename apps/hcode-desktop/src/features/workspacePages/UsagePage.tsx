import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";
import { selectCacheHitPercent, selectContextLeftPercent } from "../threads/threadSelectors";
import { formatCount } from "./shared";

export function UsagePage({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const usage = thread?.usage ?? null;
  const providerCount = runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0;
  const skillsCount = runtime.skills?.data.reduce((total, entry) => total + entry.skills.length, 0) ?? 0;
  const pluginsCount = runtime.plugins?.marketplaces.reduce((total, marketplace) => total + marketplace.plugins.length, 0) ?? 0;

  return (
    <div className="workspace-page usage-page">
      <header className="workspace-page-header">
        <div>
          <h2>运行统计</h2>
          <p>优先显示真实线程 usage 事件；来源拆分、余额和跨线程费用聚合会明确标注待接入。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{thread?.title ?? "未选择线程"}</span>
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
          <span>Session cost</span>
          <strong>{usage ? `$${usage.totalCostUsd.toFixed(3)}` : "--"}</strong>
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
        title="Pending aggregate APIs"
        emptyLabel="No pending aggregates."
        items={[
          {
            id: "usage-by-source",
            label: "来源拆分",
            meta: "executor / planner / docs / diagnostics 等来源统计需要 app-server usage 聚合 API。",
            status: "pending API",
          },
          {
            id: "balance",
            label: "余额与预算",
            meta: "Provider 余额、预算阈值和团队计费需要 provider/billing API。",
            status: "pending API",
          },
          {
            id: "cross-thread",
            label: "跨线程统计",
            meta: "当前只显示选中线程 usage，不合成整个工作区历史费用。",
            status: "pending API",
          },
        ]}
      />
    </div>
  );
}
