import { Globe2, Terminal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import type { McpServerStatus } from "../../../generated/app-server/v2/McpServerStatus";
import { SegmentedControl } from "../../../ui/select";
import { useT } from "../../i18n/i18n";
import { InlineConfirmButton } from "../components/InlineConfirmButton";
import {
  readStoredMcpServers,
  type StoredMcpServer,
  writeStoredMcpServers,
} from "../mcpServerPersistence";
import { useSettingsMutation } from "../useSettingsMutation";

type McpDraft = {
  name: string;
  transport: "stdio" | "http";
  command: string;
  args: string;
  url: string;
  bearerTokenEnvVar: string;
  enabled: boolean;
};

const emptyDraft: McpDraft = {
  name: "",
  transport: "stdio",
  command: "",
  args: "",
  url: "",
  bearerTokenEnvVar: "",
  enabled: true,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function draftFromStored(name: string, stored: StoredMcpServer): McpDraft {
  const config = isRecord(stored.config) ? stored.config : {};
  const args = Array.isArray(config.args) ? config.args.filter((item): item is string => typeof item === "string").join("\n") : "";
  const url = typeof config.url === "string" ? config.url : "";
  return {
    name,
    transport: url ? "http" : "stdio",
    command: typeof config.command === "string" ? config.command : "",
    args,
    url,
    bearerTokenEnvVar: typeof config.bearer_token_env_var === "string" ? config.bearer_token_env_var : "",
    enabled: stored.enabled,
  };
}

function configFromDraft(draft: McpDraft): JsonValue {
  if (draft.transport === "http") {
    return {
      url: draft.url.trim(),
      ...(draft.bearerTokenEnvVar.trim() ? { bearer_token_env_var: draft.bearerTokenEnvVar.trim() } : {}),
    };
  }
  return {
    command: draft.command.trim(),
    args: draft.args.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
  };
}

function validHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      || (url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]", "::1"].includes(url.hostname));
  } catch {
    return false;
  }
}

function runtimeServerSearchText(server: McpServerStatus): string {
  return [
    server.name,
    server.serverInfo?.title,
    server.serverInfo?.description,
    server.serverInfo?.websiteUrl,
    ...Object.keys(server.tools),
  ].filter(Boolean).join(" ").toLowerCase();
}

export function McpManagementSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const t = useT();
  const current = readStoredMcpServers(runtime);
  const signature = JSON.stringify(current);
  const [servers, setServers] = useState<Record<string, StoredMcpServer>>(current);
  const [draft, setDraft] = useState<McpDraft>(emptyDraft);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  const runtimeRows = runtime.mcpServers?.data ?? [];
  const runtimeByName = useMemo(() => new Map(runtimeRows.map((row) => [row.name, row])), [runtimeRows]);

  useEffect(() => { setServers(current); }, [signature]);

  const configuredNames = useMemo(() => Object.keys(servers).sort(), [servers]);
  const failedNames = useMemo(() => configuredNames.filter((name) => servers[name]?.enabled && !runtimeByName.has(name)), [configuredNames, runtimeByName, servers]);
  const disabledNames = useMemo(() => configuredNames.filter((name) => !servers[name]?.enabled), [configuredNames, servers]);
  const availableRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return [...runtimeRows]
      .filter((server) => !normalized || runtimeServerSearchText(server).includes(normalized))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [query, runtimeRows]);

  useEffect(() => {
    if (!failedNames.length) return;
    const timer = window.setInterval(() => {
      void runtime.reloadMcpServers().then(() => runtime.refreshCapabilityState()).catch(() => undefined);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [failedNames.length, runtime]);

  async function persist(nextServers: Record<string, StoredMcpServer>, success: string) {
    const result = await mutation.mutate(async () => {
      await writeStoredMcpServers(runtime, nextServers);
      setServers(nextServers);
    }, { success, reload: false });
    return result !== null;
  }

  async function saveDraft() {
    mutation.clearFeedback();
    const name = draft.name.trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(name)) return mutation.setError("Server 名称只能包含字母、数字、点、下划线和横线");
    if (draft.transport === "stdio" && !draft.command.trim()) return mutation.setError("stdio Server 必须填写 command");
    if (draft.transport === "http" && !validHttpUrl(draft.url.trim())) return mutation.setError("远程 MCP 必须使用 HTTPS，本机回环地址可使用 HTTP");
    const next = { ...servers };
    if (editingName && editingName !== name) delete next[editingName];
    next[name] = { config: configFromDraft(draft), enabled: draft.enabled };
    if (await persist(next, "MCP 配置已保存并重新加载")) {
      setDraft(emptyDraft);
      setEditingName(null);
    }
  }

  function edit(name: string) {
    const stored = servers[name];
    if (!stored) return;
    setEditingName(name);
    setDraft(draftFromStored(name, stored));
    mutation.clearFeedback();
  }

  async function remove(name: string) {
    const next = { ...servers };
    delete next[name];
    await persist(next, `已删除 ${name}`);
  }

  async function toggle(name: string) {
    const stored = servers[name];
    if (!stored) return;
    const next = { ...servers, [name]: { ...stored, enabled: !stored.enabled } };
    await persist(next, `${name} 已${stored.enabled ? "停用" : "启用"}`);
  }

  async function reloadAll(message = "MCP Server 已重新加载") {
    await mutation.mutate(async () => {
      await runtime.reloadMcpServers();
    }, { success: message });
  }

  async function login(name: string) {
    await mutation.mutate(async () => {
      const response = await runtime.loginMcpServer({ name, scopes: null, threadId: runtime.selectedThreadId, timeoutSecs: null });
      await window.hcodeDesktop?.openExternal?.(response.authorizationUrl);
    }, { success: "已在系统浏览器打开 OAuth 授权页面", reload: false });
  }

  function toggleExpanded(name: string) {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  function configuredRow(name: string, state: "failed" | "disabled") {
    const stored = servers[name];
    if (!stored) return null;
    const item = draftFromStored(name, stored);
    return <article className="settings-data-row settings-mcp-row" key={name}>
      <div>
        <strong>{name}</strong>
        <p>{item.transport === "http" ? item.url : `${item.command} ${item.args.replace(/\n/g, " ")}`}</p>
        <div className="settings-chip-row"><span>{item.transport}</span><span>{state}</span>{state === "failed" && runtime.errors["mcpServerStatus/list"] ? <span>{runtime.errors["mcpServerStatus/list"]}</span> : null}</div>
      </div>
      <div className="settings-row-actions">
        <button type="button" disabled={mutation.busy} onClick={() => edit(name)}>{t("common.edit")}</button>
        <button type="button" disabled={mutation.busy} onClick={() => void toggle(name)}>{stored.enabled ? t("common.disable") : t("common.enable")}</button>
        {state === "failed" ? <button type="button" disabled={mutation.busy} onClick={() => void reloadAll(`已重试 ${name}`)}>{t("common.retry")}</button> : null}
        <InlineConfirmButton className="settings-danger-button" disabled={mutation.busy} confirmLabel="确认删除" onConfirm={() => remove(name)}>{t("common.delete")}</InlineConfirmButton>
      </div>
    </article>;
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.mcp.title")}</h2><p>活动 Server 写入 mcp_servers；停用 Server 移出活动配置。Runtime 状态与配置状态分开展示。</p></div><button type="button" disabled={mutation.busy} onClick={() => { setDraft(emptyDraft); setEditingName(null); mutation.clearFeedback(); }}>{t("common.add")}</button></header>
      <div className="settings-control-grid">
        <label><span>名称</span><input value={draft.name} onChange={(event) => setDraft((value) => ({ ...value, name: event.target.value }))} /></label>
        <div className="settings-control-field"><span>Transport</span><SegmentedControl ariaLabel="MCP Transport" value={draft.transport} onChange={(transport) => setDraft((value) => ({ ...value, transport }))} options={[
          { value: "stdio", label: "stdio", description: "启动本地命令", icon: <Terminal size={14} /> },
          { value: "http", label: "HTTP / SSE", description: "连接远程服务", icon: <Globe2 size={14} /> },
        ]} /></div>
        {draft.transport === "stdio" ? <><label><span>Command</span><input value={draft.command} onChange={(event) => setDraft((value) => ({ ...value, command: event.target.value }))} /></label><label className="settings-wide-control"><span>Args，每行一个</span><textarea value={draft.args} onChange={(event) => setDraft((value) => ({ ...value, args: event.target.value }))} /></label></> : <><label className="settings-wide-control"><span>URL</span><input value={draft.url} onChange={(event) => setDraft((value) => ({ ...value, url: event.target.value }))} placeholder="https://example.com/mcp" /></label><label><span>Bearer Token Env Var</span><input value={draft.bearerTokenEnvVar} onChange={(event) => setDraft((value) => ({ ...value, bearerTokenEnvVar: event.target.value }))} /></label></>}
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((value) => ({ ...value, enabled: event.target.checked }))} /><span>保存后启用</span></label></div>
      <div className="settings-button-row"><button type="button" disabled={mutation.busy} onClick={() => void saveDraft()}>{editingName ? "保存修改" : "添加 Server"}</button><button type="button" disabled={mutation.busy} onClick={() => void reloadAll()}>{t("common.refresh")}</button></div>
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>

    {failedNames.length ? <section className="settings-field-group"><header className="settings-card-header"><div><h2>{t("settings.mcp.failed")}</h2><p>这些配置已启用，但 Runtime 没有返回对应 Server。</p></div><button type="button" disabled={mutation.busy} onClick={() => void reloadAll("已重试全部失败 Server")}>{t("settings.mcp.retryAll")}</button></header><div className="settings-data-list">{failedNames.map((name) => configuredRow(name, "failed"))}</div></section> : null}

    {disabledNames.length ? <section className="settings-field-group"><h2>已停用 Server</h2><div className="settings-data-list">{disabledNames.map((name) => configuredRow(name, "disabled"))}</div></section> : null}

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.mcp.available")}</h2><p>{runtimeRows.length} 个 Runtime Server</p></div><input type="search" placeholder="搜索 Server 或 Tool" value={query} onChange={(event) => setQuery(event.target.value)} /></header>
      <div className="settings-data-list">
        {availableRows.map((server) => {
          const stored = servers[server.name];
          const configured = stored ? draftFromStored(server.name, stored) : null;
          const isExpanded = expanded.has(server.name);
          const tools = Object.entries(server.tools).sort(([left], [right]) => left.localeCompare(right));
          return <article className="settings-data-row settings-mcp-row" key={server.name}>
            <div>
              <strong>{server.serverInfo?.title ?? server.name}</strong>
              <p>{server.serverInfo?.description ?? server.serverInfo?.websiteUrl ?? configured?.url ?? configured?.command ?? server.name}</p>
              <div className="settings-chip-row"><span>{server.authStatus}</span><span>{tools.length} tools</span><span>{server.resources.length} resources</span><span>{server.resourceTemplates.length} templates</span></div>
              {isExpanded ? <div className="settings-mcp-details">
                <h4>Tools</h4>
                {tools.length ? <ul>{tools.map(([name, tool]) => <li key={name}><strong>{name}</strong>{tool?.description ? <span>{tool.description}</span> : null}</li>)}</ul> : <p>没有 Tool。</p>}
                {server.resources.length ? <><h4>Resources</h4><ul>{server.resources.map((resource) => <li key={resource.uri}><strong>{resource.name ?? resource.uri}</strong><span>{resource.uri}</span></li>)}</ul></> : null}
              </div> : null}
            </div>
            <div className="settings-row-actions">
              <button type="button" onClick={() => toggleExpanded(server.name)}>{isExpanded ? "收起" : "详情"}</button>
              {stored ? <button type="button" disabled={mutation.busy} onClick={() => edit(server.name)}>{t("common.edit")}</button> : null}
              {stored ? <button type="button" disabled={mutation.busy} onClick={() => void toggle(server.name)}>{stored.enabled ? t("common.disable") : t("common.enable")}</button> : null}
              {server.authStatus === "notLoggedIn" ? <button type="button" disabled={mutation.busy} onClick={() => void login(server.name)}>OAuth</button> : null}
              <button type="button" disabled={mutation.busy} onClick={() => void reloadAll(`已重载 ${server.name}`)}>{t("common.retry")}</button>
              {stored ? <InlineConfirmButton className="settings-danger-button" disabled={mutation.busy} confirmLabel="确认删除" onConfirm={() => remove(server.name)}>{t("common.delete")}</InlineConfirmButton> : null}
            </div>
          </article>;
        })}
        {!availableRows.length ? <p className="integration-note">{query ? "没有匹配的 MCP Server。" : t("settings.mcp.noServers")}</p> : null}
      </div>
    </section>
  </div>;
}
