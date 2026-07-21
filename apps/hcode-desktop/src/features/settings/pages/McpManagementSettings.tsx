import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import {
  readStoredMcpServers,
  type StoredMcpServer,
  writeStoredMcpServers,
} from "../mcpServerPersistence";
import { SettingsDataList } from "./SettingsDataList";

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

export function McpManagementSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const current = readStoredMcpServers(runtime);
  const signature = JSON.stringify(current);
  const [servers, setServers] = useState<Record<string, StoredMcpServer>>(current);
  const [draft, setDraft] = useState<McpDraft>(emptyDraft);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const runtimeRows = runtime.mcpServers?.data ?? [];

  useEffect(() => { setServers(current); }, [signature]);
  const names = useMemo(() => Object.keys(servers).sort(), [servers]);

  async function persist(nextServers: Record<string, StoredMcpServer>, message: string) {
    setStatus(message);
    await writeStoredMcpServers(runtime, nextServers);
    setServers(nextServers);
    setStatus("MCP 配置已保存并重新加载");
  }

  async function saveDraft() {
    const name = draft.name.trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(name)) return setStatus("Server 名称只能包含字母、数字、点、下划线和横线");
    if (draft.transport === "stdio" && !draft.command.trim()) return setStatus("stdio Server 必须填写 command");
    if (draft.transport === "http" && !validHttpUrl(draft.url.trim())) return setStatus("远程 MCP 必须使用 HTTPS，本机回环地址可使用 HTTP");
    const next = { ...servers };
    if (editingName && editingName !== name) delete next[editingName];
    next[name] = { config: configFromDraft(draft), enabled: draft.enabled };
    try {
      await persist(next, "正在保存 MCP Server...");
      setDraft(emptyDraft);
      setEditingName(null);
    } catch (error) { setStatus(error instanceof Error ? error.message : "MCP Server 保存失败"); }
  }

  function edit(name: string) {
    const stored = servers[name];
    if (!stored) return;
    setEditingName(name);
    setDraft(draftFromStored(name, stored));
  }

  async function remove(name: string) {
    const next = { ...servers };
    delete next[name];
    try { await persist(next, `正在删除 ${name}...`); } catch (error) { setStatus(error instanceof Error ? error.message : "删除失败"); }
  }

  async function toggle(name: string) {
    const stored = servers[name];
    if (!stored) return;
    const next = { ...servers, [name]: { ...stored, enabled: !stored.enabled } };
    try { await persist(next, `正在${stored.enabled ? "停用" : "启用"} ${name}...`); } catch (error) { setStatus(error instanceof Error ? error.message : "状态修改失败"); }
  }

  async function login(name: string) {
    try {
      const response = await runtime.loginMcpServer({ name, scopes: null, threadId: runtime.selectedThreadId, timeoutSecs: null });
      await window.hcodeDesktop?.openExternal?.(response.authorizationUrl);
      setStatus("已在系统浏览器打开 OAuth 授权页面");
    } catch (error) { setStatus(error instanceof Error ? error.message : "OAuth 启动失败"); }
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>MCP Server 管理</h2><p>活动 Server 写入 mcp_servers；停用 Server 移出活动配置，重新启用时恢复。</p></div><button type="button" onClick={() => { setDraft(emptyDraft); setEditingName(null); }}>新建 Server</button></header>
      <div className="settings-control-grid">
        <label><span>名称</span><input value={draft.name} onChange={(event) => setDraft((value) => ({ ...value, name: event.target.value }))} /></label>
        <label><span>Transport</span><select value={draft.transport} onChange={(event) => setDraft((value) => ({ ...value, transport: event.target.value as McpDraft["transport"] }))}><option value="stdio">stdio</option><option value="http">HTTP / SSE</option></select></label>
        {draft.transport === "stdio" ? <><label><span>Command</span><input value={draft.command} onChange={(event) => setDraft((value) => ({ ...value, command: event.target.value }))} /></label><label className="settings-wide-control"><span>Args，每行一个</span><textarea value={draft.args} onChange={(event) => setDraft((value) => ({ ...value, args: event.target.value }))} /></label></> : <><label className="settings-wide-control"><span>URL</span><input value={draft.url} onChange={(event) => setDraft((value) => ({ ...value, url: event.target.value }))} placeholder="https://example.com/mcp" /></label><label><span>Bearer Token Env Var</span><input value={draft.bearerTokenEnvVar} onChange={(event) => setDraft((value) => ({ ...value, bearerTokenEnvVar: event.target.value }))} /></label></>}
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((value) => ({ ...value, enabled: event.target.checked }))} /><span>保存后启用</span></label></div>
      <div className="settings-button-row"><button type="button" onClick={() => void saveDraft()}>{editingName ? "保存修改" : "添加 Server"}</button><button type="button" onClick={() => void runtime.reloadMcpServers()}>重新加载</button></div>
      {status ? <p className="integration-note">{status}</p> : null}
    </section>

    <section className="settings-field-group"><h2>已配置 Server</h2><div className="settings-data-list">{names.map((name) => {
      const stored = servers[name];
      if (!stored) return null;
      const item = draftFromStored(name, stored);
      const runtimeStatus = runtimeRows.find((row) => row.name === name);
      return <article className="settings-data-row" key={name}><div><strong>{name}</strong><p>{item.transport === "http" ? item.url : `${item.command} ${item.args.replace(/\n/g, " ")}`}</p><div className="settings-chip-row"><span>{item.transport}</span><span>{stored.enabled ? "enabled" : "disabled"}</span><span>{runtimeStatus?.authStatus ?? "not loaded"}</span></div></div><div className="settings-row-actions"><button type="button" onClick={() => edit(name)}>编辑</button><button type="button" onClick={() => void toggle(name)}>{stored.enabled ? "停用" : "启用"}</button>{runtimeStatus ? <button type="button" onClick={() => void login(name)}>OAuth</button> : null}<button type="button" onClick={() => void remove(name)}>删除</button></div></article>;
    })}{!names.length ? <p className="integration-note">尚未配置 MCP Server。</p> : null}</div></section>

    <SettingsDataList title="Runtime 状态" emptyLabel={runtime.errors["mcpServerStatus/list"] ?? "Runtime 未返回 MCP Server。"} items={runtimeRows.map((server) => ({ id: server.name, label: server.serverInfo?.title ?? server.name, meta: server.serverInfo?.description ?? server.serverInfo?.websiteUrl ?? server.name, status: server.authStatus, badges: [`${Object.keys(server.tools).length} tools`, `${server.resources.length} resources`] }))} />
  </div>;
}
