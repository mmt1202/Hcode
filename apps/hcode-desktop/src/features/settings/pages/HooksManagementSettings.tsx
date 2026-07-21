import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import { SettingsDataList } from "./SettingsDataList";

type HookDraft = {
  id: string;
  event: string;
  matcher: string;
  scriptPath: string;
  timeout: number;
  enabled: boolean;
};

const events = ["preToolUse", "permissionRequest", "postToolUse", "preCompact", "postCompact", "sessionStart", "userPromptSubmit", "subagentStart", "subagentStop", "stop"];
const fileEvent: Record<string, string> = { preToolUse: "PreToolUse", permissionRequest: "PermissionRequest", postToolUse: "PostToolUse", preCompact: "PreCompact", postCompact: "PostCompact", sessionStart: "SessionStart", userPromptSubmit: "UserPromptSubmit", subagentStart: "SubagentStart", subagentStop: "SubagentStop", stop: "Stop" };
const emptyDraft: HookDraft = { id: "", event: "preToolUse", matcher: "*", scriptPath: "", timeout: 30, enabled: true };

function joinPath(root: string, ...parts: string[]) {
  const separator = root.includes("\\") ? "\\" : "/";
  return [root.replace(/[\\/]$/, ""), ...parts].join(separator);
}

function normalizePath(value: string) {
  return value.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

function isSafeWorkspaceScript(workspace: string, scriptPath: string) {
  const root = `${normalizePath(workspace)}/`;
  const candidate = normalizePath(scriptPath);
  return candidate.startsWith(root)
    && /\.(?:js|mjs|cjs|ps1|sh)$/i.test(candidate)
    && !/[\r\n;&|><`]/.test(scriptPath);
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
  const value = JSON.parse(raw) as { formatVersion?: number; hooks?: HookDraft[] };
  return value.formatVersion === 1 && Array.isArray(value.hooks) ? value.hooks : [];
}

function hookCommand(path: string) {
  const quoted = `\"${path}\"`;
  if (/\.m?[jc]s$/i.test(path)) return `node ${quoted}`;
  if (/\.ps1$/i.test(path)) return `powershell -NoProfile -File ${quoted}`;
  return quoted;
}

function buildRuntimeHooks(hooks: HookDraft[]): JsonValue {
  const active: Record<string, JsonValue> = {};
  for (const hook of hooks.filter((item) => item.enabled)) {
    const event = fileEvent[hook.event] ?? hook.event;
    const groups = Array.isArray(active[event]) ? active[event] as JsonValue[] : [];
    groups.push({
      matcher: hook.matcher.trim() || "*",
      hooks: [{ type: "command", command: hookCommand(hook.scriptPath), timeout: hook.timeout }],
    });
    active[event] = groups;
  }
  return active;
}

export function HooksManagementSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const workspace = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const directory = workspace ? joinPath(workspace, ".hcode") : "";
  const configPath = directory ? joinPath(directory, "config.toml") : "";
  const draftStorePath = directory ? joinPath(directory, "desktop-hooks.json") : "";
  const [hooks, setHooks] = useState<HookDraft[]>([]);
  const [draft, setDraft] = useState<HookDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const runtimeHooks = useMemo(() => (runtime.hooks?.data ?? []).flatMap((entry) => entry.hooks.map((hook) => ({ entry, hook }))), [runtime.hooks]);

  async function load() {
    if (!draftStorePath) return setStatus("请先选择工作区");
    try {
      const response = await runtime.readFsFile({ path: draftStorePath });
      const next = parseDraftStore(decodeText(response.dataBase64));
      setHooks(next);
      setStatus(`已读取 ${next.length} 个项目 Hook`);
    } catch {
      setHooks([]);
      setStatus("当前项目尚未创建 HCode Hook 配置");
    }
  }
  useEffect(() => { void load(); }, [draftStorePath]);

  async function persist(next: HookDraft[]) {
    if (!workspace || !directory || !configPath || !draftStorePath) throw new Error("请先选择工作区");
    if (next.some((hook) => !isSafeWorkspaceScript(workspace, hook.scriptPath))) throw new Error("Hook 只能引用当前工作区内的 js/mjs/cjs/ps1/sh 脚本，且路径不能包含 Shell 元字符");
    await runtime.createDirectory({ path: directory });
    await runtime.writeFsFile({
      path: draftStorePath,
      dataBase64: encodeText(`${JSON.stringify({ formatVersion: 1, hooks: next }, null, 2)}\n`),
    });
    await runtime.writeConfigValue({
      expectedVersion: null,
      filePath: configPath,
      keyPath: "hooks",
      mergeStrategy: "replace",
      value: buildRuntimeHooks(next),
    });
    await runtime.refreshCapabilityState();
    setHooks(next);
    setStatus(`活动 Hook 已写入 ${configPath}；禁用草稿保存在 ${draftStorePath}`);
  }

  async function saveDraft() {
    if (!isSafeWorkspaceScript(workspace, draft.scriptPath)) return setStatus("请选择当前工作区内的脚本文件");
    const id = editingId ?? `${draft.event}-${Date.now()}`;
    try {
      await persist([{ ...draft, id }, ...hooks.filter((item) => item.id !== editingId)]);
      setDraft(emptyDraft);
      setEditingId(null);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Hook 保存失败"); }
  }

  async function toggle(hook: HookDraft) {
    try { await persist(hooks.map((item) => item.id === hook.id ? { ...item, enabled: !item.enabled } : item)); } catch (error) { setStatus(error instanceof Error ? error.message : "Hook 状态保存失败"); }
  }

  async function remove(hook: HookDraft) {
    try { await persist(hooks.filter((item) => item.id !== hook.id)); } catch (error) { setStatus(error instanceof Error ? error.message : "Hook 删除失败"); }
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>项目 Hooks</h2><p>活动 Hook 写入项目 .hcode/config.toml 的正式 HooksToml；禁用草稿单独保存，便于再次启用。</p></div><button type="button" onClick={() => { setDraft(emptyDraft); setEditingId(null); }}>新建 Hook</button></header>
      <div className="settings-control-grid">
        <label><span>事件</span><select value={draft.event} onChange={(event) => setDraft((current) => ({ ...current, event: event.target.value }))}>{events.map((event) => <option key={event} value={event}>{event}</option>)}</select></label>
        <label><span>Matcher</span><input value={draft.matcher} onChange={(event) => setDraft((current) => ({ ...current, matcher: event.target.value }))} /></label>
        <label><span>Timeout 秒</span><input type="number" min="1" max="3600" value={draft.timeout} onChange={(event) => setDraft((current) => ({ ...current, timeout: Number(event.target.value) || 30 }))} /></label>
        <label className="settings-wide-control"><span>工作区脚本绝对路径</span><input value={draft.scriptPath} onChange={(event) => setDraft((current) => ({ ...current, scriptPath: event.target.value }))} placeholder={workspace ? joinPath(workspace, "scripts", "hook.mjs") : "请先选择工作区"} /></label>
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))} /><span>启用 Hook</span></label></div>
      <div className="settings-button-row"><button type="button" disabled={!workspace} onClick={() => void saveDraft()}>{editingId ? "保存修改" : "添加 Hook"}</button><button type="button" onClick={() => void load()}>重新读取</button></div>
      <p className="integration-note">Runtime 配置：{configPath || "未选择工作区"}</p>
      {runtime.configRequirements?.requirements?.allowManagedHooksOnly ? <p className="settings-error-note">企业策略只允许 Managed Hooks，项目 Hook 会被忽略。</p> : null}
      {status ? <p className="integration-note">{status}</p> : null}
    </section>
    <section className="settings-field-group"><h2>已配置 Hook</h2><div className="settings-data-list">{hooks.map((hook) => <article className="settings-data-row" key={hook.id}><div><strong>{hook.event}</strong><p>{hook.scriptPath}</p><div className="settings-chip-row"><span>{hook.matcher}</span><span>{hook.timeout}s</span><span>{hook.enabled ? "enabled" : "disabled"}</span></div></div><div className="settings-row-actions"><button type="button" onClick={() => { setEditingId(hook.id); setDraft(hook); }}>编辑</button><button type="button" onClick={() => void toggle(hook)}>{hook.enabled ? "停用" : "启用"}</button><button type="button" onClick={() => void remove(hook)}>删除</button></div></article>)}{!hooks.length ? <p className="integration-note">当前项目没有 Hook。</p> : null}</div></section>
    <SettingsDataList title="Runtime Hooks" emptyLabel="Runtime 尚未返回 Hook。" items={runtimeHooks.map(({ entry, hook }) => ({ id: `${entry.cwd}:${hook.key}`, label: hook.key, meta: hook.command ?? hook.sourcePath, status: hook.enabled ? hook.trustStatus : "disabled", details: [`event: ${hook.eventName}`, `source: ${hook.source}`, `path: ${hook.sourcePath}`], badges: [hook.isManaged ? "managed" : "user", hook.handlerType] }))} />
  </div>;
}
