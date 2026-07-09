import { useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

type SearchEntry = {
  id: string;
  label: string;
  meta: string;
  section: string;
  status?: string;
  badges?: string[];
};

function buildSearchEntries(runtime: AppServerRuntimeController): SearchEntry[] {
  const threadEntries = (runtime.threadList?.data ?? []).map((thread) => ({
    id: `thread:${thread.id}`,
    label: thread.name ?? thread.preview ?? "未命名线程",
    meta: [thread.preview, thread.modelProvider].filter(Boolean).join(" · "),
    section: "threads",
    status: thread.status.type,
    badges: ["thread", thread.modelProvider],
  }));

  const mcpEntries = (runtime.mcpServers?.data ?? []).map((server) => ({
    id: `mcp:${server.name}`,
    label: server.serverInfo?.title ?? server.name,
    meta: server.serverInfo?.description ?? `${Object.keys(server.tools).length} tools`,
    section: "mcp",
    status: server.authStatus,
    badges: ["MCP"],
  }));

  const skillEntries = (runtime.skills?.data ?? []).flatMap((entry) =>
    entry.skills.map((skill) => ({
      id: `skill:${entry.cwd}:${skill.path}`,
      label: skill.interface?.displayName ?? skill.name,
      meta: skill.interface?.shortDescription ?? skill.description,
      section: "skills",
      status: skill.enabled ? "enabled" : "disabled",
      badges: ["skill", skill.scope],
    })),
  );

  const pluginEntries = (runtime.plugins?.marketplaces ?? []).flatMap((marketplace) =>
    marketplace.plugins.map((plugin) => ({
      id: `plugin:${marketplace.name}:${plugin.id}`,
      label: plugin.interface?.displayName ?? plugin.name,
      meta: plugin.interface?.shortDescription ?? plugin.source.type,
      section: "plugins",
      status: plugin.installed ? (plugin.enabled ? "enabled" : "installed") : "available",
      badges: ["plugin", marketplace.name],
    })),
  );

  const docsEntries = runtime.docsSummary ? [
    {
      id: "docs:summary",
      label: "OpenHarmony docs index",
      meta: runtime.docsSummary.sourceRepository,
      section: "docs",
      status: `${runtime.docsSummary.documentCount} docs`,
      badges: ["docs", "search"],
    },
  ] : [];

  const providerEntries = (runtime.providerDefaults?.data ?? []).map((provider) => ({
    id: `provider:${provider.id}`,
    label: provider.name,
    meta: provider.baseUrl ?? provider.kind,
    section: "providers",
    status: provider.defaultModel ?? provider.envKey ?? "preset",
    badges: ["provider"],
  }));

  return [
    ...threadEntries,
    ...mcpEntries,
    ...skillEntries,
    ...pluginEntries,
    ...docsEntries,
    ...providerEntries,
  ];
}

export function SearchPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const [query, setQuery] = useState("");
  const entries = useMemo(() => buildSearchEntries(runtime), [runtime]);
  const visibleEntries = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return entries;
    return entries.filter((entry) =>
      `${entry.label} ${entry.meta} ${entry.section}`.toLowerCase().includes(normalizedQuery),
    );
  }, [entries, query]);

  return (
    <div className="workspace-page search-page">
      <header className="workspace-page-header">
        <div>
          <h2>全局搜索</h2>
          <p>搜索当前真实 runtime 已返回的线程、MCP、Skills、Plugins、Provider 和 Docs 索引摘要。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{visibleEntries.length} results</span>
        </div>
      </header>

      <label className="workspace-search-bar">
        <span>⌕</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索线程、技能、MCP、插件、docs、provider"
        />
      </label>

      <SettingsDataList
        title="Search results"
        emptyLabel="当前查询没有命中真实 runtime 数据。"
        items={visibleEntries.map((entry) => ({
          id: entry.id,
          label: entry.label,
          meta: entry.meta,
          status: entry.status,
          badges: [entry.section, ...(entry.badges ?? [])],
        }))}
      />

      <section className="settings-field-group">
        <h2>Integration status</h2>
        <p className="integration-note">
          conversations、projects、tasks、tool calls、patch/diff 和 settings 精细索引还没有独立搜索 API，当前结果只来自已加载的真实 runtime
          数据，不生成假搜索索引。
        </p>
      </section>
    </div>
  );
}
