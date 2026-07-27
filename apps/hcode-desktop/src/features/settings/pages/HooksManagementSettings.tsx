import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Braces, CheckCircle2, FileCode2, Plus, RefreshCw, Search, ShieldCheck, WandSparkles } from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import { HCodeSelect, SegmentedControl, type HCodeSelectOption } from "../../../ui/select";
import { useT } from "../../i18n/i18n";
import { InlineConfirmButton } from "../components/InlineConfirmButton";
import { useSettingsMutation } from "../useSettingsMutation";
import { applyHookTemplate, filterHooks, hookStatusSummary, HOOK_TEMPLATES, type HookDraftModel } from "./hookSettingsModel";
import "../settingsAutomationWorkbench.css";

type HookScope = "project" | "global";
type HookDraft = HookDraftModel;

const events = ["preToolUse", "permissionRequest", "postToolUse", "preCompact", "postCompact", "sessionStart", "userPromptSubmit", "subagentStart", "subagentStop", "stop"];
const eventDescriptions: Record<string, string> = {
  preToolUse: "工具调用开始前执行",
  permissionRequest: "Runtime 发起权限审批时执行",
  postToolUse: "工具调用完成后执行",
  preCompact: "上下文压缩开始前执行",
  postCompact: "上下文压缩完成后执行",
  sessionStart: "会话启动时执行",
  userPromptSubmit: "用户消息提交后执行",
  subagentStart: "子代理启动时执行",
  subagentStop: "子代理结束时执行",
  stop: "任务停止时执行",
};
const eventOptions: HCodeSelectOption<string>[] = events.map((event) => ({
  value: event,
  label: event,
  description: eventDescriptions[event],
  group: event.includes("Tool") || event === "permissionRequest" ? "工具与权限" : event.includes("Compact") ? "上下文" : "会话与代理",
}));
const fileEvent: Record<string, string> = { preToolUse: "PreToolUse", permissionRequest: "PermissionRequest", postToolUse: "PostToolUse", preCompact: "PreCompact", postCompact: "PostCompact", sessionStart: "SessionStart", userPromptSubmit: "UserPromptSubmit", subagentStart: "SubagentStart", subagentStop: "SubagentStop", stop: "Stop" };
const emptyDraft: HookDraft = { id: "", event: "preToolUse", matcher: "*", description: "", scriptPath: "", timeout: 30, enabled: true };

function joinPath(root: string, ...parts: string[]) {
  const separator = root.includes("\\") ? "\\" : "/";
  return [root.replace(/[\\/]$/, ""), ...parts].join(separator);
}

function normalizedAbsolutePath(value: string) {
  const slash = value.replace(/\\/g, "/");
  const prefix = /^[A-Za-z]:\//.test(slash) ? slash.slice(0, 3).toLowerCase() : slash.startsWith("//") ? "//" : slash.startsWith("/") ? "/" : "";
  if (!prefix) return null;
  const rest = prefix === "//" ? slash.slice(2) : prefix === "/" ? slash.slice(1) : slash.slice(3);
  const segments: string[] = [];
  for (const segment of rest.split("/").filter(Boolean)) {
    if (segment === ".") continue;
    if (segment === "..") return null;
    segments.push(segment);
  }
  if (prefix === "/" && segments.length === 0) return "/";
  if (/^[a-z]:\/$/.test(prefix) && segments.length === 0) return prefix;
  if (prefix === "//" && segments.length === 0) return "//";
  return `${prefix}${segments.join("/")}`.replace(/\/+$/, "").toLowerCase();
}

function isPathInsideWorkspace(workspace: string, candidatePath: string) {
  const root = normalizedAbsolutePath(workspace);
  const candidate = normalizedAbsolutePath(candidatePath);
  if (!root || !candidate || root === "//") return false;
  if (root === "/") return candidate.startsWith("/") && candidate !== "/";
  const boundary = root.endsWith("/") ? root : `${root}/`;
  return candidate.startsWith(boundary);
}

function isSafeWorkspaceScript(workspace: string, scriptPath: string) {
  if (!workspace.trim() || !scriptPath.trim()) return false;
  if (/[\u0000\r\n;&|><`"'$%]/.test(scriptPath)) return false;
  return isPathInsideWorkspace(workspace, scriptPath) && /\.(?:js|mjs|cjs|ps1|sh)$/i.test(scriptPath);
}

function encodeText(value: string) {
  let binary = "";
  for (const byte of new TextEncoder().encode(value)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decodeText(value: string) {
  const binary = atob(value);
  return new TextDecoder().decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
}

function parseDraftStore(raw: string): HookDraft[] {
  const value = JSON.parse(raw) as { formatVersion?: number; hooks?: unknown[] };
  if (![1, 2].includes(value.formatVersion ?? 0) || !Array.isArray(value.hooks)) return [];
  return value.hooks.flatMap((candidate) => {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return [];
    const hook = candidate as Partial<HookDraft>;
    if (typeof hook.id !== "string" || typeof hook.event !== "string" || typeof hook.scriptPath !== "string") return [];
    return [{
      id: hook.id,
      event: events.includes(hook.event) ? hook.event : "preToolUse",
      matcher: typeof hook.matcher === "string" ? hook.matcher : "*",
      description: typeof hook.description === "string" ? hook.description : "",
      scriptPath: hook.scriptPath,
      timeout: typeof hook.timeout === "number" && Number.isFinite(hook.timeout) ? Math.min(3600, Math.max(1, Math.round(hook.timeout))) : 30,
      enabled: hook.enabled !== false,
    }];
  });
}

function hookCommand(path: string) {
  const quoted = `\"${path}\"`;
  if (/\.m?[jc]s$/i.test(path)) return `node ${quoted}`;
  if (/\.ps1$/i.test(path)) return `powershell -NoProfile -NonInteractive -File ${quoted}`;
  return quoted;
}

function buildRuntimeHooks(hooks: HookDraft[]): JsonValue {
  const active: Record<string, JsonValue> = {};
  for (const hook of hooks.filter((item) => item.enabled)) {
    const event = fileEvent[hook.event] ?? hook.event;
    const groups = Array.isArray(active[event]) ? active[event] as JsonValue[] : [];
    groups.push({ matcher: hook.matcher.trim() || "*", hooks: [{ type: "command", command: hookCommand(hook.scriptPath), timeout: hook.timeout }] });
    active[event] = groups;
  }
  return active;
}

export function HooksManagementSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const t = useT();
  const workspace = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const directory = workspace ? joinPath(workspace, ".hcode") : "";
  const configPath = directory ? joinPath(directory, "config.toml") : "";
  const draftStorePath = directory ? joinPath(directory, "desktop-hooks.json") : "";
  const [scope, setScope] = useState<HookScope>("project");
  const [hooks, setHooks] = useState<HookDraft[]>([]);
  const [draft, setDraft] = useState<HookDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [validation, setValidation] = useState<string | null>(null);
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  const runtimeHooks = useMemo(() => (runtime.hooks?.data ?? []).flatMap((entry) => entry.hooks.map((hook) => ({ entry, hook }))), [runtime.hooks]);
  const projectRuntimeHooks = useMemo(() => runtimeHooks.filter(({ entry }) => Boolean(workspace) && normalizedAbsolutePath(entry.cwd) === normalizedAbsolutePath(workspace)), [runtimeHooks, workspace]);
  const globalRuntimeHooks = useMemo(() => runtimeHooks.filter(({ entry }) => !workspace || normalizedAbsolutePath(entry.cwd) !== normalizedAbsolutePath(workspace)), [runtimeHooks, workspace]);
  const visibleHooks = useMemo(() => filterHooks(hooks, query), [hooks, query]);
  const summary = useMemo(() => hookStatusSummary(hooks), [hooks]);
  const managedOnly = Boolean(runtime.configRequirements?.requirements?.allowManagedHooksOnly);

  async function load() {
    mutation.clearFeedback();
    setValidation(null);
    if (!draftStorePath) return mutation.setError("请先选择工作区");
    try {
      const response = await runtime.readFsFile({ path: draftStorePath });
      const next = parseDraftStore(decodeText(response.dataBase64));
      setHooks(next);
      mutation.setSuccess(`已读取 ${next.length} 个项目 Hook`);
    } catch {
      setHooks([]);
      mutation.setSuccess("当前项目尚未创建 HCode Hook 配置");
    }
  }

  useEffect(() => { void load(); }, [draftStorePath]);

  async function persist(next: HookDraft[], success: string, allowManagedCleanup = false) {
    const result = await mutation.mutate(async () => {
      if (managedOnly && !allowManagedCleanup) throw new Error("企业策略只允许 Managed Hooks，不能新增、修改或启停项目 Hook");
      if (!workspace || !directory || !configPath || !draftStorePath) throw new Error("请先选择工作区");
      const invalid = next.find((hook) => !isSafeWorkspaceScript(workspace, hook.scriptPath));
      if (invalid) throw new Error(`Hook ${invalid.description || invalid.event} 只能引用当前工作区内的 js/mjs/cjs/ps1/sh 脚本，且路径不能含穿越段、变量展开、引号或 Shell 控制字符`);
      for (const hook of next) {
        const metadata = await runtime.readFsMetadata({ path: hook.scriptPath });
        if (!metadata.isFile || metadata.isSymlink) throw new Error(`Hook 脚本必须是普通文件，不能是目录或符号链接：${hook.scriptPath}`);
      }
      await runtime.createDirectory({ path: directory });
      await runtime.writeFsFile({ path: draftStorePath, dataBase64: encodeText(`${JSON.stringify({ formatVersion: 2, hooks: next }, null, 2)}\n`) });
      await runtime.writeConfigValue({ expectedVersion: null, filePath: configPath, keyPath: "hooks", mergeStrategy: "replace", value: buildRuntimeHooks(next) });
      setHooks(next);
    }, { success });
    return result !== null;
  }

  async function validateDraft() {
    mutation.clearFeedback();
    setValidation(null);
    if (managedOnly) return mutation.setError("企业策略只允许 Managed Hooks，项目 Hook 不能生效");
    if (!isSafeWorkspaceScript(workspace, draft.scriptPath)) return mutation.setError("请选择当前工作区内的安全脚本文件");
    try {
      const metadata = await runtime.readFsMetadata({ path: draft.scriptPath });
      if (!metadata.isFile || metadata.isSymlink) throw new Error("Hook 脚本必须是普通文件，不能是目录或符号链接");
      setValidation(`配置有效：${draft.event} · ${draft.matcher.trim() || "*"} · ${hookCommand(draft.scriptPath)}`);
    } catch (error) {
      mutation.setError(error instanceof Error ? error.message : "Hook 配置验证失败");
    }
  }

  async function saveDraft() {
    mutation.clearFeedback();
    setValidation(null);
    if (managedOnly) return mutation.setError("企业策略只允许 Managed Hooks，不能保存项目 Hook");
    if (!isSafeWorkspaceScript(workspace, draft.scriptPath)) return mutation.setError("请选择当前工作区内的安全脚本文件");
    const id = editingId ?? `${draft.event}-${Date.now()}`;
    if (await persist([{ ...draft, id }, ...hooks.filter((item) => item.id !== editingId)], editingId ? "Hook 修改已保存" : "Hook 已添加")) {
      setDraft(emptyDraft);
      setEditingId(null);
    }
  }

  async function toggle(hook: HookDraft) {
    await persist(hooks.map((item) => item.id === hook.id ? { ...item, enabled: !item.enabled } : item), `${hook.description || hook.event} 已${hook.enabled ? "停用" : "启用"}`);
  }

  async function remove(hook: HookDraft) {
    await persist(hooks.filter((item) => item.id !== hook.id), `${hook.description || hook.event} 已删除`, true);
  }

  const visibleRuntimeHooks = scope === "project" ? projectRuntimeHooks : globalRuntimeHooks;

  return <div className="settings-form-surface settings-automation-workbench" data-setting-id="hooks.scope" tabIndex={-1}>
    <section className="settings-automation-overview">
      <div><span className="settings-automation-overview-icon"><Braces size={22} /></span><div><h2>Hooks 自动化</h2><p>在工具、权限、上下文和任务生命周期事件中运行受控脚本。</p></div></div>
      <SegmentedControl size="sm" value={scope} onChange={setScope} options={[{ value: "project", label: t("settings.hooks.project") }, { value: "global", label: t("settings.hooks.global") }]} />
    </section>

    <section className="settings-automation-metrics">
      <div><span>已配置</span><strong>{scope === "project" ? summary.total : globalRuntimeHooks.length}</strong></div>
      <div><span>已启用</span><strong>{scope === "project" ? summary.enabled : globalRuntimeHooks.filter(({ hook }) => hook.enabled).length}</strong></div>
      <div><span>事件类型</span><strong>{scope === "project" ? summary.events : new Set(globalRuntimeHooks.map(({ hook }) => hook.eventName)).size}</strong></div>
      <div><span>Runtime 状态</span><strong>{runtime.hooks?.data.length ? "已连接" : "无数据"}</strong></div>
    </section>

    {managedOnly ? <section className="settings-automation-policy"><ShieldCheck size={18} /><div><strong>企业策略只允许 Managed Hooks</strong><p>项目 Hook 处于只读清理模式：不能新增、修改或启停，但可以删除本地遗留配置。Runtime 只加载管理员托管的 Hook。</p></div></section> : null}

    {scope === "project" ? <>
      <section className="settings-automation-templates">
        <header><div><h2>快速模板</h2><p>模板只填写事件、Matcher 和说明，不会生成或执行未知脚本。</p></div><WandSparkles size={18} /></header>
        <div>{HOOK_TEMPLATES.map((template) => <button key={template.id} type="button" disabled={managedOnly} onClick={() => { setDraft((current) => applyHookTemplate(template, current)); setEditingId(null); mutation.clearFeedback(); setValidation(null); }}><strong>{template.label}</strong><span>{template.description}</span><small>{template.event}</small></button>)}</div>
      </section>

      <section className="settings-automation-editor">
        <header><div><h2>{editingId ? "编辑 Hook" : "新建 Hook"}</h2><p>脚本必须位于当前工作区，且只能使用 js、mjs、cjs、ps1 或 sh 文件。</p></div><span className={draft.enabled ? "is-enabled" : ""}>{draft.enabled ? "启用" : "停用"}</span></header>
        <div className="settings-control-grid">
          <div className="settings-control-field"><span>事件</span><HCodeSelect searchable ariaLabel="Hook 事件" value={draft.event} options={eventOptions} disabled={managedOnly} onChange={(event) => setDraft((current) => ({ ...current, event }))} /></div>
          <label><span>Matcher</span><input disabled={managedOnly} value={draft.matcher} onChange={(event) => setDraft((current) => ({ ...current, matcher: event.target.value }))} placeholder="*" /></label>
          <label><span>超时（秒）</span><input disabled={managedOnly} type="number" min="1" max="3600" value={draft.timeout} onChange={(event) => setDraft((current) => ({ ...current, timeout: Number(event.target.value) || 30 }))} /></label>
          <label className="settings-wide-control"><span>说明</span><input disabled={managedOnly} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} placeholder="这个 Hook 的用途" /></label>
          <label className="settings-wide-control"><span>工作区脚本</span><input disabled={managedOnly} value={draft.scriptPath} onChange={(event) => setDraft((current) => ({ ...current, scriptPath: event.target.value }))} placeholder={workspace ? joinPath(workspace, "scripts", "hook.mjs") : "请先选择工作区"} /></label>
        </div>
        <label className="settings-automation-toggle"><input type="checkbox" disabled={managedOnly} checked={draft.enabled} onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))} /><span>保存后立即启用</span></label>
        {validation ? <p className="settings-automation-validation"><CheckCircle2 size={15} />{validation}</p> : null}
        {mutation.error ? <p className="settings-error-note"><AlertTriangle size={15} />{mutation.error}</p> : null}
        {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
        {mutation.success ? <p className="settings-automation-validation"><CheckCircle2 size={15} />{mutation.success}</p> : null}
        <div className="settings-button-row"><button type="button" className="settings-secondary-action" disabled={!workspace || mutation.busy || managedOnly} onClick={() => void validateDraft()}><ShieldCheck size={15} />验证配置</button><button type="button" disabled={!workspace || mutation.busy || managedOnly} onClick={() => void saveDraft()}><Plus size={15} />{editingId ? "保存修改" : "添加 Hook"}</button><button type="button" className="settings-secondary-action" onClick={() => { setDraft(emptyDraft); setEditingId(null); mutation.clearFeedback(); setValidation(null); }}>取消</button></div>
        <p className="settings-automation-path">配置文件：{configPath || "未选择工作区"}</p>
      </section>

      <section className="settings-automation-list">
        <header><div><h2>项目 Hooks</h2><p>启停、编辑或删除当前项目保存的 Hook。</p></div><div><label><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索事件、说明或脚本" /></label><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void load()}><RefreshCw size={14} />刷新</button></div></header>
        <div>{visibleHooks.length ? visibleHooks.map((hook) => <article key={hook.id} className={hook.enabled ? "is-enabled" : "is-disabled"}><span className="settings-automation-row-icon"><FileCode2 size={17} /></span><div><strong>{hook.description || hook.event}</strong><p>{hook.scriptPath}</p><span className="settings-automation-tags"><span>{hook.event}</span><span>{hook.matcher}</span><span>{hook.timeout}s</span><span>{hook.enabled ? "已启用" : "已停用"}</span></span></div><div><button type="button" className="settings-secondary-action" disabled={mutation.busy || managedOnly} onClick={() => { setEditingId(hook.id); setDraft(hook); mutation.clearFeedback(); setValidation(null); }}>编辑</button><button type="button" className="settings-secondary-action" disabled={mutation.busy || managedOnly} onClick={() => void toggle(hook)}>{hook.enabled ? "停用" : "启用"}</button><InlineConfirmButton className="settings-danger-button" disabled={mutation.busy} confirmLabel="确认删除" onConfirm={() => remove(hook)}>删除</InlineConfirmButton></div></article>) : <div className="settings-automation-empty"><Braces size={28} /><strong>当前项目没有 Hook</strong><p>选择模板或创建第一个自动化 Hook。</p></div>}</div>
      </section>
    </> : <section className="settings-automation-readonly"><ShieldCheck size={22} /><div><h2>全局 Hooks 目前为只读</h2><p>Runtime 尚未提供专用的全局 Hooks 写入 RPC。HCode 只展示权威状态，不会通过通用配置覆盖未知用户文件。</p></div></section>}

    <section className="settings-automation-runtime">
      <header><div><h2>{scope === "project" ? "项目 Runtime Hooks" : "全局 Runtime Hooks"}</h2><p>这里展示 Runtime 实际加载的结果，用于核对配置是否生效。</p></div><span>{visibleRuntimeHooks.length} 项</span></header>
      <div>{visibleRuntimeHooks.length ? visibleRuntimeHooks.map(({ entry, hook }) => <article key={`${entry.cwd}:${hook.key}`}><span className="settings-automation-row-icon"><Braces size={16} /></span><div><strong>{hook.key}</strong><p>{hook.command ?? hook.sourcePath}</p><span className="settings-automation-tags"><span>{hook.eventName}</span><span>{hook.kind}</span><span>{hook.enabled ? hook.trustStatus : "disabled"}</span><span>{entry.hasErrors ? "错误" : entry.hasWarnings ? "警告" : "已就绪"}</span></span></div></article>) : <div className="settings-automation-empty"><Braces size={28} /><strong>Runtime 尚未返回 Hook</strong><p>刷新 Runtime 或检查项目配置是否被策略忽略。</p></div>}</div>
    </section>
  </div>;
}
