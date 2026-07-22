import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import { HCodeSelect, SegmentedControl, type HCodeSelectOption } from "../../../ui/select";
import { useT } from "../../i18n/i18n";
import { InlineConfirmButton } from "../components/InlineConfirmButton";
import { useSettingsMutation } from "../useSettingsMutation";
import { SettingsDataList } from "./SettingsDataList";

type HookScope = "project" | "global";

type HookDraft = {
  id: string;
  event: string;
  matcher: string;
  description: string;
  scriptPath: string;
  timeout: number;
  enabled: boolean;
};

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
  return `${prefix}${segments.join("/")}`.replace(/\/+$/, "").toLowerCase();
}

function isSafeWorkspaceScript(workspace: string, scriptPath: string) {
  if (!workspace.trim() || !scriptPath.trim()) return false;
  if (/[\u0000\r\n;&|><`"'$%]/.test(scriptPath)) return false;
  const root = normalizedAbsolutePath(workspace);
  const candidate = normalizedAbsolutePath(scriptPath);
  if (!root || !candidate) return false;
  return candidate.startsWith(`${root}/`)
    && /\.(?:js|mjs|cjs|ps1|sh)$/i.test(candidate);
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
    groups.push({
      matcher: hook.matcher.trim() || "*",
      hooks: [{ type: "command", command: hookCommand(hook.scriptPath), timeout: hook.timeout }],
    });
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
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  const runtimeHooks = useMemo(() => (runtime.hooks?.data ?? []).flatMap((entry) => entry.hooks.map((hook) => ({ entry, hook }))), [runtime.hooks]);
  const projectRuntimeHooks = useMemo(() => runtimeHooks.filter(({ entry }) => Boolean(workspace) && normalizedAbsolutePath(entry.cwd) === normalizedAbsolutePath(workspace)), [runtimeHooks, workspace]);
  const globalRuntimeHooks = useMemo(() => runtimeHooks.filter(({ entry }) => !workspace || normalizedAbsolutePath(entry.cwd) !== normalizedAbsolutePath(workspace)), [runtimeHooks, workspace]);

  async function load() {
    mutation.clearFeedback();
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

  async function persist(next: HookDraft[], success: string) {
    const result = await mutation.mutate(async () => {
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

  async function saveDraft() {
    mutation.clearFeedback();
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
    await persist(hooks.filter((item) => item.id !== hook.id), `${hook.description || hook.event} 已删除`);
  }

  const visibleRuntimeHooks = scope === "project" ? projectRuntimeHooks : globalRuntimeHooks;

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.hooks.title")}</h2><p>项目 Hook 使用 Codex HooksToml；全局 Scope 只展示 Runtime 权威状态，避免覆盖未知用户配置。</p></div><SegmentedControl size="sm" value={scope} onChange={setScope} options={[{ value: "project", label: t("settings.hooks.project") }, { value: "global", label: t("settings.hooks.global") }]} /></header>
      {scope === "project" ? <>
        <div className="settings-control-grid">
          <div className="settings-control-field"><span>事件</span><HCodeSelect searchable ariaLabel="Hook 事件" value={draft.event} options={eventOptions} onChange={(event) => setDraft((current) => ({ ...current, event }))} /></div>
          <label><span>Matcher</span><input value={draft.matcher} onChange={(event) => setDraft((current) => ({ ...current, matcher: event.target.value }))} /></label>
          <label><span>Timeout 秒</span><input type="number" min="1" max="3600" value={draft.timeout} onChange={(event) => setDraft((current) => ({ ...current, timeout: Number(event.target.value) || 30 }))} /></label>
          <label className="settings-wide-control"><span>{t("settings.hooks.description")}</span><input value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} /></label>
          <label className="settings-wide-control"><span>{t("settings.hooks.command")}</span><input value={draft.scriptPath} onChange={(event) => setDraft((current) => ({ ...current, scriptPath: event.target.value }))} placeholder={workspace ? joinPath(workspace, "scripts", "hook.mjs") : "请先选择工作区"} /></label>
        </div>
        <div className="settings-toggle-list"><label><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))} /><span>启用 Hook</span></label></div>
        <div className="settings-button-row"><button type="button" disabled={!workspace || mutation.busy} onClick={() => void saveDraft()}>{editingId ? "保存修改" : "添加 Hook"}</button><button type="button" disabled={mutation.busy} onClick={() => void load()}>{t("common.refresh")}</button><button type="button" onClick={() => { setDraft(emptyDraft); setEditingId(null); mutation.clearFeedback(); }}>{t("common.cancel")}</button></div>
        <p className="integration-note">Runtime 配置：{configPath || "未选择工作区"}</p>
        {runtime.configRequirements?.requirements?.allowManagedHooksOnly ? <p className="settings-error-note">企业策略只允许 Managed Hooks，项目 Hook 会被忽略。</p> : null}
      </> : <p className="integration-note">全局 Hook 当前为只读。专用全局 Hooks RPC 尚未提供，不能通过通用配置覆盖来冒险修改。</p>}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>

    {scope === "project" ? <section className="settings-field-group"><h2>已配置 Hook</h2><div className="settings-data-list">{hooks.map((hook) => <article className="settings-data-row" key={hook.id}><div><strong>{hook.description || hook.event}</strong><p>{hook.scriptPath}</p><div className="settings-chip-row"><span>{hook.event}</span><span>{hook.matcher}</span><span>{hook.timeout}s</span><span>{hook.enabled ? "enabled" : "disabled"}</span></div></div><div className="settings-row-actions"><button type="button" disabled={mutation.busy} onClick={() => { setEditingId(hook.id); setDraft(hook); mutation.clearFeedback(); }}>{t("common.edit")}</button><button type="button" disabled={mutation.busy} onClick={() => void toggle(hook)}>{hook.enabled ? t("common.disable") : t("common.enable")}</button><InlineConfirmButton className="settings-danger-button" disabled={mutation.busy} confirmLabel="确认删除" onConfirm={() => remove(hook)}>{t("common.delete")}</InlineConfirmButton></div></article>)}{!hooks.length ? <p className="integration-note">当前项目没有 Hook。</p> : null}</div></section> : null}

    <SettingsDataList title={scope === "project" ? "项目 Runtime Hooks" : "全局 Runtime Hooks"} emptyLabel="Runtime 尚未返回 Hook。" items={visibleRuntimeHooks.map(({ entry, hook }) => ({ id: `${entry.cwd}:${hook.key}`, label: hook.key, meta: hook.command ?? hook.sourcePath, status: hook.enabled ? hook.trustStatus : "disabled", details: [`event: ${hook.eventName}`, `source: ${hook.source}`, `path: ${hook.sourcePath}`], badges: [hook.kind, entry.hasErrors ? "error" : entry.hasWarnings ? "warning" : "ready"] }))} />
  </div>;
}
