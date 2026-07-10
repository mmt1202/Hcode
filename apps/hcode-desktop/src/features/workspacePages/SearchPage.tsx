import { useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { FsGetMetadataResponse } from "../../generated/app-server/v2/FsGetMetadataResponse";
import { SettingsDataList } from "../settings/pages/SettingsDataList";
import type { FuzzyFileSearchResult } from "../../generated/app-server/FuzzyFileSearchResult";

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
  const [fileResults, setFileResults] = useState<FuzzyFileSearchResult[]>([]);
  const [fileSearchStatus, setFileSearchStatus] = useState<string | null>(null);
  const [operationStatus, setOperationStatus] = useState<string | null>(null);
  const [fileMetadata, setFileMetadata] = useState<FsGetMetadataResponse | null>(null);
  const [metadataPath, setMetadataPath] = useState<string | null>(null);
  const entries = useMemo(() => buildSearchEntries(runtime), [runtime]);
  const visibleEntries = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return entries;
    return entries.filter((entry) =>
      `${entry.label} ${entry.meta} ${entry.section}`.toLowerCase().includes(normalizedQuery),
    );
  }, [entries, query]);
  const roots = useMemo(
    () => Array.from(new Set([
      runtime.selectedThread?.cwd,
      runtime.connection.workspaceRoot,
      runtime.hcodeSettings?.toolchainWorkspaceRoot,
    ].filter((value): value is string => Boolean(value)))),
    [runtime.connection.workspaceRoot, runtime.hcodeSettings?.toolchainWorkspaceRoot, runtime.selectedThread?.cwd],
  );

  async function runFileSearch() {
    const trimmed = query.trim();
    if (!trimmed) {
      setFileSearchStatus("请输入文件搜索关键字");
      setFileResults([]);
      return;
    }
    if (roots.length === 0) {
      setFileSearchStatus("app-server 未返回可搜索 root");
      setFileResults([]);
      return;
    }

    setFileSearchStatus("正在调用 fuzzyFileSearch...");
    try {
      const response = await runtime.searchFiles({ cancellationToken: null, query: trimmed, roots });
      setFileResults(response.files);
      setFileSearchStatus(`${response.files.length} files`);
    } catch (error) {
      setFileResults([]);
      setFileSearchStatus(error instanceof Error ? error.message : "文件搜索失败");
    }
  }

  async function openThread(entryId: string) {
    const threadId = entryId.replace(/^thread:/, "");
    setOperationStatus("正在打开真实线程...");
    try {
      await runtime.selectThread(threadId);
      setOperationStatus("线程已打开");
    } catch (error) {
      setOperationStatus(error instanceof Error ? error.message : "打开线程失败");
    }
  }

  async function readFileMetadata(file: FuzzyFileSearchResult) {
    const separator = file.root.includes("\\") ? "\\" : "/";
    const fullPath = file.path.startsWith(file.root)
      ? file.path
      : `${file.root}${file.root.endsWith("/") || file.root.endsWith("\\") ? "" : separator}${file.path}`;
    setOperationStatus("正在读取文件 metadata...");
    try {
      const response = await runtime.readFsMetadata({ path: fullPath });
      setFileMetadata(response);
      setMetadataPath(fullPath);
      setOperationStatus("文件 metadata 已读取");
    } catch (error) {
      setFileMetadata(null);
      setMetadataPath(fullPath);
      setOperationStatus(error instanceof Error ? error.message : "文件 metadata 读取失败");
    }
  }

  return (
    <div className="workspace-page search-page">
      <header className="workspace-page-header">
        <div>
          <h2>全局搜索</h2>
          <p>搜索当前真实 runtime 已返回的线程、MCP、Skills、Plugins、Provider、Docs 摘要，并通过 fuzzyFileSearch 搜索工作区文件。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{visibleEntries.length} results</span>
          {fileSearchStatus ? <span className="settings-state-pill">{fileSearchStatus}</span> : null}
          {operationStatus ? <span className="settings-state-pill">{operationStatus}</span> : null}
        </div>
      </header>

      <label className="workspace-search-bar">
        <span>⌕</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void runFileSearch();
            }
          }}
          placeholder="搜索线程、技能、MCP、插件、docs、provider"
        />
        <button type="button" onClick={() => void runFileSearch()}>文件</button>
      </label>

      <SettingsDataList
        title="File search results"
        emptyLabel="当前没有 fuzzyFileSearch 文件结果。"
        items={fileResults.map((file) => ({
          id: `${file.root}:${file.path}`,
          label: file.file_name,
          meta: file.path,
          status: file.match_type,
          details: [`root: ${file.root}`, `score: ${file.score}`],
          badges: ["fuzzyFileSearch"],
        }))}
      />

      {fileResults.length ? (
        <section className="settings-field-group">
          <h2>File actions</h2>
          <div className="settings-data-list">
            {fileResults.slice(0, 12).map((file) => (
              <article className="settings-data-row" key={`${file.root}:${file.path}:actions`}>
                <div>
                  <strong>{file.file_name}</strong>
                  <p>{file.path}</p>
                </div>
                <button type="button" onClick={() => void readFileMetadata(file)}>
                  Metadata
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <SettingsDataList
        title="Selected file metadata"
        emptyLabel="尚未读取文件 metadata。"
        items={fileMetadata && metadataPath ? [
          {
            id: metadataPath,
            label: metadataPath,
            meta: fileMetadata.isDirectory ? "directory" : fileMetadata.isFile ? "file" : "other",
            status: fileMetadata.isSymlink ? "symlink" : "normal",
            details: [
              `createdAtMs: ${fileMetadata.createdAtMs}`,
              `modifiedAtMs: ${fileMetadata.modifiedAtMs}`,
            ],
            badges: ["fs/getMetadata"],
          },
        ] : []}
      />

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

      {visibleEntries.some((entry) => entry.section === "threads") ? (
        <section className="settings-field-group">
          <h2>Thread actions</h2>
          <div className="settings-data-list">
            {visibleEntries.filter((entry) => entry.section === "threads").slice(0, 10).map((entry) => (
              <article className="settings-data-row" key={`${entry.id}:actions`}>
                <div>
                  <strong>{entry.label}</strong>
                  <p>{entry.meta}</p>
                </div>
                <button type="button" onClick={() => void openThread(entry.id)}>
                  打开
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <SettingsDataList
        title="Search roots"
        emptyLabel="app-server 未返回搜索 root。"
        items={roots.map((root) => ({
          id: root,
          label: root,
          meta: "fuzzyFileSearch root",
          status: runtime.connection.status,
          badges: ["root"],
        }))}
      />
    </div>
  );
}
