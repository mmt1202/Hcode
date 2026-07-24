import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe2,
  KeyRound,
  Plus,
  RefreshCw,
  Server,
  Terminal,
  Wrench,
} from "lucide-react";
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
import { isConfigKeyManaged } from "../settingsOrigin";
import { useSettingsWorkbench } from "../SettingsWorkbench";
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

type McpView = "servers" | "connect";
type McpWizardStep = 0 | 1 | 2;

const emptyDraft: McpDraft = {
  name: "",
  transport: "stdio",
  command: "",
  args: "",
  url: "",
  bearerTokenEnvVar: "",
  enabled: true,
};

const wizardSteps = [
  { label: "连接类型", description: "名称与 Transport" },
  { label: "连接详情", description: "命令、URL 与认证" },
  { label: "检查并保存", description: "确认作用域和权限" },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function draftFromStoredMcpServer(name: string, stored: StoredMcpServer): McpDraft {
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

export function configFromMcpDraft(draft: McpDraft): JsonValue {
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

export function validMcpHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      || (url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]", "::1"].includes(url.hostname));
  } catch {
    return false;
  }
}

export function mcpDraftValidationErrors(
  draft: McpDraft,
  step: McpWizardStep,
  existingNames: readonly string[],
  editingName: string | null,
): string[] {
  const name = draft.name.trim();
  const errors: string[] = [];
  if (step >= 0) {
    if (!/^[a-zA-Z0-9._-]+$/.test(name)) errors.push("Server 名称只能包含字母、数字、点、下划线和横线");
    if (!editingName && existingNames.includes(name)) errors.push("同名 MCP Server 已存在");
  }
  if (step >= 1) {
    if (draft.transport === "stdio" && !draft.command.trim()) errors.push("stdio Server 必须填写 command");
    if (draft.transport === "http" && !validMcpHttpUrl(draft.url.trim())) errors.push("远程 MCP 必须使用 HTTPS，本机回环地址可使用 HTTP");
  }
  return errors;
}

function runtimeServerSearchText(server: McpServerStatus): string {
  return [
    server.name,
    server.serverInfo?.title,
    server.serverInfo?.description,
    server.serverInfo?.websiteUrl,
    ...Object.keys(server.tools),
    ...server.resources.map((resource) => resource.name ?? resource.uri),
  ].filter(Boolean).join(" ").toLowerCase();
}

function joinPath(root: string, ...parts: string[]) {
  const separator = root.includes("\\") ? "\\" : "/";
  return [root.replace(/[\\/]$/, ""), ...parts].join(separator);
}

function authLabel(status: McpServerStatus["authStatus"] | null | undefined) {
  switch (status) {
    case "oAuth": return "OAuth 已登录";
    case "bearerToken": return "Bearer Token";
    case "notLoggedIn": return "等待 OAuth";
    case "unsupported": return "无需认证";
    default: return "未连接";
  }
}

export function McpManagementSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const t = useT();
  const { activeScope, advancedMode } = useSettingsWorkbench();
  const current = readStoredMcpServers(runtime);
  const signature = JSON.stringify(current);
  const [servers, setServers] = useState<Record<string, StoredMcpServer>>(current);
  const [draft, setDraft] = useState<McpDraft>(emptyDraft);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [view, setView] = useState<McpView>("servers");
  const [wizardStep, setWizardStep] = useState<McpWizardStep>(0);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  const runtimeRows = runtime.mcpServers?.data ?? [];
  const runtimeByName = useMemo(() => new Map(runtimeRows.map((row) => [row.name, row])), [runtimeRows]);
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const workspaceConfigPath = workspaceRoot ? joinPath(workspaceRoot, ".hcode", "config.toml") : "";
  const managedLocked = isConfigKeyManaged("mcp_servers", runtime.config?.origins);
  const scopeError = activeScope === "workspace" && !workspaceRoot ? "当前没有可写入项目设置的工作区" : null;

  useEffect(() => { setServers(current); }, [signature]);

  const configuredNames = useMemo(() => Object.keys(servers).sort(), [servers]);
  const failedNames = useMemo(() => configuredNames.filter((name) => servers[name]?.enabled && !runtimeByName.has(name)), [configuredNames, runtimeByName, servers]);
  const disabledNames = useMemo(() => configuredNames.filter((name) => !servers[name]?.enabled), [configuredNames, servers]);
  const allNames = useMemo(() => [...new Set([...configuredNames, ...runtimeRows.map((row) => row.name)])].sort(), [configuredNames, runtimeRows]);
  const visibleNames = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return allNames;
    return allNames.filter((name) => {
      const runtimeServer = runtimeByName.get(name);
      const stored = servers[name];
      const storedDraft = stored ? draftFromStoredMcpServer(name, stored) : null;
      return [
        name,
        runtimeServer ? runtimeServerSearchText(runtimeServer) : "",
        storedDraft?.command,
        storedDraft?.url,
      ].filter(Boolean).join(" ").toLowerCase().includes(normalized);
    });
  }, [allNames, query, runtimeByName, servers]);

  const readyCount = runtimeRows.filter((server) => server.authStatus !== "notLoggedIn").length;
  const authRequiredCount = runtimeRows.filter((server) => server.authStatus === "notLoggedIn").length;
  const wizardErrors = mcpDraftValidationErrors(draft, wizardStep, configuredNames, editingName);

  useEffect(() => {
    if (!failedNames.length) return;
    const timer = window.setInterval(() => {
      void runtime.reloadMcpServers().then(() => runtime.refreshCapabilityState()).catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [failedNames.length, runtime]);

  async function persist(nextServers: Record<string, StoredMcpServer>, success: string) {
    if (managedLocked) {
      mutation.setError("MCP Server 配置由企业策略锁定");
      return false;
    }
    if (scopeError) {
      mutation.setError(scopeError);
      return false;
    }
    const filePath = activeScope === "workspace" ? workspaceConfigPath : null;
    const result = await mutation.mutate(async () => {
      await writeStoredMcpServers(runtime, nextServers, filePath);
      setServers(nextServers);
    }, { success, reload: false });
    return result !== null;
  }

  function startAdd() {
    setDraft(emptyDraft);
    setEditingName(null);
    setWizardStep(0);
    setView("connect");
    mutation.clearFeedback();
  }

  function edit(name: string) {
    const stored = servers[name];
    if (!stored || managedLocked) return;
    setEditingName(name);
    setDraft(draftFromStoredMcpServer(name, stored));
    setWizardStep(0);
    setView("connect");
    mutation.clearFeedback();
  }

  async function saveDraft() {
    mutation.clearFeedback();
    const errors = mcpDraftValidationErrors(draft, 2, configuredNames, editingName);
    if (errors.length) {
      mutation.setError(errors[0]);
      return;
    }
    const name = draft.name.trim();
    const next = { ...servers };
    if (editingName && editingName !== name) delete next[editingName];
    next[name] = { config: configFromMcpDraft(draft), enabled: draft.enabled };
    if (await persist(next, `${name} 已保存并重新加载`)) {
      setDraft(emptyDraft);
      setEditingName(null);
      setWizardStep(0);
      setView("servers");
    }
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

  return <div className="settings-mcp-workbench">
    <section className="settings-mcp-overview" data-setting-id="mcp.runtime" tabIndex={-1}>
      <div className="settings-mcp-overview-copy">
        <span className="settings-mcp-overview-icon"><Server size={19} /></span>
        <div><h2>MCP 连接中心</h2><p>连接本地或远程 Server，并查看 OAuth、Tools、Resources 与 Runtime 状态。</p></div>
      </div>
      <div className="settings-mcp-summary">
        <div><span>已配置</span><strong>{configuredNames.length}</strong></div>
        <div><span>运行中</span><strong>{readyCount}</strong></div>
        <div><span>等待认证</span><strong>{authRequiredCount}</strong></div>
        <div><span>异常</span><strong>{failedNames.length}</strong></div>
      </div>
      <div className="settings-mcp-overview-actions">
        <button type="button" disabled={mutation.busy} onClick={() => void reloadAll()}><RefreshCw size={13} />刷新 Runtime</button>
        <button className="is-primary" type="button" disabled={managedLocked || mutation.busy} onClick={startAdd}><Plus size={13} />新增连接</button>
      </div>
      {managedLocked ? <p className="settings-warning-note">MCP Server 列表由企业托管配置控制，本页可查看状态和完成 OAuth，但不能修改连接。</p> : null}
      {scopeError ? <p className="settings-error-note">{scopeError}</p> : null}
    </section>

    {view === "connect" ? <section className="settings-mcp-wizard" data-setting-id="mcp.servers" tabIndex={-1}>
      <header className="settings-card-header">
        <div><h2>{editingName ? `编辑 ${editingName}` : "连接 MCP Server"}</h2><p>按步骤配置连接；保存后 HCode 会立即重载 MCP Runtime。</p></div>
        <button type="button" onClick={() => setView("servers")}><ChevronLeft size={13} />返回列表</button>
      </header>
      <ol className="settings-mcp-steps">
        {wizardSteps.map((step, index) => <li className={index === wizardStep ? "is-current" : index < wizardStep ? "is-complete" : ""} key={step.label}>
          <span>{index < wizardStep ? <CheckCircle2 size={13} /> : index + 1}</span>
          <div><strong>{step.label}</strong><small>{step.description}</small></div>
        </li>)}
      </ol>

      {wizardStep === 0 ? <div className="settings-mcp-wizard-body" data-setting-id="mcp.transport" tabIndex={-1}>
        <label><span>Server 名称</span><input autoFocus value={draft.name} onChange={(event) => setDraft((value) => ({ ...value, name: event.target.value }))} placeholder="例如 github、filesystem、harmony-docs" /></label>
        <div className="settings-control-field"><span>Transport</span><SegmentedControl ariaLabel="MCP Transport" value={draft.transport} onChange={(transport) => setDraft((value) => ({ ...value, transport }))} options={[
          { value: "stdio", label: "stdio", description: "启动本地命令", icon: <Terminal size={14} /> },
          { value: "http", label: "HTTP / SSE", description: "连接远程或本机服务", icon: <Globe2 size={14} /> },
        ]} /></div>
        <div className="settings-mcp-security-note"><ShieldCheck size={15} /><span>仅添加可信来源。MCP Server 可以执行工具、读取资源并连接外部系统。</span></div>
      </div> : null}

      {wizardStep === 1 ? <div className="settings-mcp-wizard-body" data-setting-id="mcp.authentication" tabIndex={-1}>
        {draft.transport === "stdio" ? <>
          <label><span>Command</span><input autoFocus value={draft.command} onChange={(event) => setDraft((value) => ({ ...value, command: event.target.value }))} placeholder="npx、node、python 或本地可执行文件" /></label>
          <label><span>Args，每行一个</span><textarea value={draft.args} onChange={(event) => setDraft((value) => ({ ...value, args: event.target.value }))} placeholder="-y\n@modelcontextprotocol/server-filesystem\nD:\\Projects" /></label>
        </> : <>
          <label><span>Server URL</span><input autoFocus value={draft.url} onChange={(event) => setDraft((value) => ({ ...value, url: event.target.value }))} placeholder="https://example.com/mcp" /></label>
          <label><span>Bearer Token 环境变量</span><input value={draft.bearerTokenEnvVar} onChange={(event) => setDraft((value) => ({ ...value, bearerTokenEnvVar: event.target.value }))} placeholder="例如 GITHUB_TOKEN；OAuth 可保存后再登录" /></label>
          <div className="settings-mcp-security-note"><KeyRound size={15} /><span>这里只保存环境变量名称，不保存 Token 明文。OAuth Server 会在连接列表中显示登录入口。</span></div>
        </>}
        <div className="settings-toggle-list"><label><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((value) => ({ ...value, enabled: event.target.checked }))} /><span>保存后立即启用并连接</span></label></div>
      </div> : null}

      {wizardStep === 2 ? <div className="settings-mcp-review">
        <div><span>名称</span><strong>{draft.name || "未填写"}</strong></div>
        <div><span>Transport</span><strong>{draft.transport === "stdio" ? "stdio 本地命令" : "HTTP / SSE"}</strong></div>
        <div><span>连接</span><strong>{draft.transport === "stdio" ? `${draft.command} ${draft.args.replace(/\n/g, " ")}`.trim() : draft.url || "未填写"}</strong></div>
        <div><span>认证</span><strong>{draft.transport === "http" ? draft.bearerTokenEnvVar || "无 Bearer Token；保存后可检测 OAuth" : "继承本地进程环境"}</strong></div>
        <div><span>作用域</span><strong>{activeScope === "workspace" ? `当前项目 · ${workspaceConfigPath}` : "用户全局"}</strong></div>
        <div><span>保存后</span><strong>{draft.enabled ? "启用并重载 Runtime" : "保存为已停用"}</strong></div>
      </div> : null}

      {wizardErrors.map((error) => <p className="settings-error-note" key={error}>{error}</p>)}
      <footer className="settings-mcp-wizard-actions">
        <button type="button" disabled={wizardStep === 0 || mutation.busy} onClick={() => setWizardStep((step) => Math.max(0, step - 1) as McpWizardStep)}><ChevronLeft size={13} />上一步</button>
        {wizardStep < 2 ? <button className="is-primary" type="button" disabled={wizardErrors.length > 0 || mutation.busy} onClick={() => setWizardStep((step) => Math.min(2, step + 1) as McpWizardStep)}>下一步<ChevronRight size={13} /></button> : <button className="is-primary" type="button" disabled={wizardErrors.length > 0 || mutation.busy || managedLocked} onClick={() => void saveDraft()}>{mutation.busy ? "正在保存…" : editingName ? "保存修改" : "保存并连接"}</button>}
      </footer>
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section> : null}

    {view === "servers" ? <section className="settings-mcp-server-list" data-setting-id="mcp.servers" tabIndex={-1}>
      <header className="settings-card-header">
        <div><h2>Server 与能力</h2><p>配置状态与 Runtime 状态分开显示；展开后可查看 Tools 和 Resources。</p></div>
        <input type="search" placeholder="搜索 Server、Tool 或 Resource" value={query} onChange={(event) => setQuery(event.target.value)} />
      </header>
      <div className="settings-mcp-filter-summary">
        <span>{visibleNames.length} 个 Server</span>
        {disabledNames.length ? <span>{disabledNames.length} 个已停用</span> : null}
        {failedNames.length ? <span className="is-warning">{failedNames.length} 个连接异常</span> : null}
      </div>
      <div className="settings-mcp-server-cards">
        {visibleNames.map((name) => {
          const stored = servers[name];
          const configured = stored ? draftFromStoredMcpServer(name, stored) : null;
          const runtimeServer = runtimeByName.get(name) ?? null;
          const isExpanded = expanded.has(name);
          const tools = runtimeServer ? Object.entries(runtimeServer.tools).sort(([left], [right]) => left.localeCompare(right)) : [];
          const failed = Boolean(stored?.enabled && !runtimeServer);
          const disabled = Boolean(stored && !stored.enabled);
          const ready = Boolean(runtimeServer && runtimeServer.authStatus !== "notLoggedIn");
          return <article className="settings-mcp-server-card" data-state={disabled ? "disabled" : failed ? "failed" : ready ? "ready" : "auth"} key={name}>
            <header>
              <span className="settings-mcp-server-icon">{configured?.transport === "stdio" ? <Terminal size={16} /> : <Globe2 size={16} />}</span>
              <div><h3>{runtimeServer?.serverInfo?.title ?? name}</h3><p>{runtimeServer?.serverInfo?.description ?? runtimeServer?.serverInfo?.websiteUrl ?? configured?.url ?? configured?.command ?? "Runtime 提供的托管 Server"}</p></div>
              <span className="settings-mcp-state">{disabled ? "已停用" : failed ? "连接失败" : authLabel(runtimeServer?.authStatus)}</span>
            </header>
            <div className="settings-mcp-capability-row" data-setting-id="mcp.capabilities" tabIndex={-1}>
              <span><Wrench size={12} />{tools.length} Tools</span>
              <span>{runtimeServer?.resources.length ?? 0} Resources</span>
              <span>{runtimeServer?.resourceTemplates.length ?? 0} Templates</span>
              <span>{configured?.transport ?? "managed"}</span>
            </div>
            {failed ? <div className="settings-mcp-error"><AlertTriangle size={13} /><span>{runtime.errors["mcpServerStatus/list"] || "配置已启用，但 Runtime 没有返回该 Server。"}</span></div> : null}
            {isExpanded ? <div className="settings-mcp-details">
              <h4>Tools</h4>
              {tools.length ? <ul>{tools.map(([toolName, tool]) => <li key={toolName}><strong>{toolName}</strong>{tool?.description ? <span>{tool.description}</span> : null}</li>)}</ul> : <p>没有 Tool。</p>}
              {runtimeServer?.resources.length ? <><h4>Resources</h4><ul>{runtimeServer.resources.map((resource) => <li key={resource.uri}><strong>{resource.name ?? resource.uri}</strong><span>{resource.uri}</span></li>)}</ul></> : null}
            </div> : null}
            <footer>
              <button type="button" onClick={() => toggleExpanded(name)}>{isExpanded ? "收起" : "查看能力"}</button>
              {runtimeServer?.authStatus === "notLoggedIn" ? <button type="button" disabled={mutation.busy} onClick={() => void login(name)}>OAuth 登录</button> : null}
              {stored ? <button type="button" disabled={managedLocked || mutation.busy} onClick={() => edit(name)}>{t("common.edit")}</button> : null}
              {stored ? <button type="button" disabled={managedLocked || mutation.busy} onClick={() => void toggle(name)}>{stored.enabled ? t("common.disable") : t("common.enable")}</button> : null}
              <button type="button" disabled={mutation.busy} onClick={() => void reloadAll(`已重载 ${name}`)}>{t("common.retry")}</button>
              {stored ? <InlineConfirmButton className="settings-danger-button" disabled={managedLocked || mutation.busy} confirmLabel="确认删除" onConfirm={() => remove(name)}>{t("common.delete")}</InlineConfirmButton> : null}
            </footer>
          </article>;
        })}
        {!visibleNames.length ? <div className="settings-model-empty"><Server size={22} /><strong>{query ? "没有匹配的 MCP Server" : "还没有 MCP Server"}</strong><span>{query ? "尝试搜索其他名称、Tool 或 Resource。" : "点击“新增连接”配置 stdio 或 HTTP Server。"}</span></div> : null}
      </div>
      {advancedMode ? <p className="integration-note">当前作用域：{activeScope === "workspace" ? workspaceConfigPath || "未选择工作区" : "用户 Runtime 配置"}。修改会通过 config/batchWrite 保存并重载 MCP Runtime。</p> : null}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section> : null}
  </div>;
}
