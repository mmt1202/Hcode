import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import {
  desktopSettingsDefaults,
  keyboardCommands,
  readDesktopSettings,
  shortcutConflicts,
  shortcutFromKeyboardEvent,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import { SettingsDataList } from "./SettingsDataList";

function cloneDefaults() {
  return JSON.parse(JSON.stringify(desktopSettingsDefaults)) as DesktopUserSettings;
}

export function KeyboardPreferencesSettings() {
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDefaults);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => { void readDesktopSettings().then((value) => { setSettings(value); setLoaded(true); }); }, []);
  const conflicts = useMemo(() => shortcutConflicts(settings.keyboard.bindings), [settings.keyboard.bindings]);

  async function save() {
    if (conflicts.length) return setStatus("存在快捷键冲突，请先解决");
    try {
      await writeDesktopSettings(settings);
      setStatus("快捷键已保存并立即生效");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "快捷键保存失败");
    }
  }

  return <div className="settings-form-surface"><section className="settings-field-group">
    <header className="settings-card-header"><div><h2>键盘快捷键</h2><p>点击输入框后直接按组合键；Backspace 清空。</p></div><div className="settings-button-row"><button type="button" onClick={() => setSettings((current) => ({ ...current, keyboard: cloneDefaults().keyboard }))}>恢复默认</button><button type="button" disabled={!loaded || conflicts.length > 0} onClick={() => void save()}>保存</button></div></header>
    <div className="settings-shortcut-list">{keyboardCommands.map((command) => <label key={command.id}><span>{command.label}</span><input readOnly value={settings.keyboard.bindings[command.id] ?? ""} onKeyDown={(event) => {
      event.preventDefault();
      event.stopPropagation();
      if (["Backspace", "Delete"].includes(event.key)) {
        setSettings((current) => ({ ...current, keyboard: { bindings: { ...current.keyboard.bindings, [command.id]: "" } } }));
        return;
      }
      const shortcut = shortcutFromKeyboardEvent(event.nativeEvent);
      if (!shortcut || ["ctrl", "meta", "alt", "shift"].includes(shortcut)) return;
      setSettings((current) => ({ ...current, keyboard: { bindings: { ...current.keyboard.bindings, [command.id]: shortcut } } }));
    }} /></label>)}</div>
    {conflicts.map(([shortcut, commands]) => <p className="settings-error-note" key={shortcut}>{shortcut} 同时分配给：{commands.join("、")}</p>)}
    {status ? <p className="integration-note">{status}</p> : null}
  </section></div>;
}

export function PermissionsPreferencesSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const config = runtime.config?.config;
  const [approval, setApproval] = useState(String(config?.approval_policy ?? "on-request"));
  const [sandbox, setSandbox] = useState(String(config?.sandbox_mode ?? "workspace-write"));
  const [networkAccess, setNetworkAccess] = useState(Boolean(config?.sandbox_workspace_write?.network_access));
  const [writableRoots, setWritableRoots] = useState((config?.sandbox_workspace_write?.writable_roots ?? []).join("\n"));
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setApproval(String(config?.approval_policy ?? "on-request"));
    setSandbox(String(config?.sandbox_mode ?? "workspace-write"));
    setNetworkAccess(Boolean(config?.sandbox_workspace_write?.network_access));
    setWritableRoots((config?.sandbox_workspace_write?.writable_roots ?? []).join("\n"));
  }, [config]);

  async function save() {
    setStatus("正在保存权限边界...");
    try {
      await Promise.all([
        runtime.writeConfigValue({ expectedVersion: null, filePath: null, keyPath: "approval_policy", mergeStrategy: "replace", value: approval }),
        runtime.writeConfigValue({ expectedVersion: null, filePath: null, keyPath: "sandbox_mode", mergeStrategy: "replace", value: sandbox }),
        runtime.writeConfigValue({ expectedVersion: null, filePath: null, keyPath: "sandbox_workspace_write", mergeStrategy: "replace", value: { network_access: networkAccess, writable_roots: writableRoots.split(/\r?\n/).map((root) => root.trim()).filter(Boolean) } }),
      ]);
      await runtime.refreshCapabilityState();
      setStatus("权限与 Sandbox 已保存");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "权限配置保存失败");
    }
  }

  return <div className="settings-form-surface"><section className="settings-field-group">
    <header className="settings-card-header"><div><h2>权限与审批</h2><p>编辑真实审批策略、Sandbox 和 workspace-write 网络/目录边界。</p></div><button type="button" onClick={() => void save()}>保存权限</button></header>
    <div className="settings-control-grid">
      <label><span>审批模式</span><select value={approval} onChange={(event) => setApproval(event.target.value)}><option value="untrusted">untrusted</option><option value="on-request">on-request</option><option value="never">never</option></select></label>
      <label><span>Sandbox</span><select value={sandbox} onChange={(event) => setSandbox(event.target.value)}><option value="read-only">read-only</option><option value="workspace-write">workspace-write</option><option value="danger-full-access">full-access</option></select></label>
      <label className="settings-wide-control"><span>可写目录，每行一个</span><textarea value={writableRoots} onChange={(event) => setWritableRoots(event.target.value)} /></label>
    </div>
    <div className="settings-toggle-list"><label><input type="checkbox" checked={networkAccess} onChange={(event) => setNetworkAccess(event.target.checked)} /><span>允许 workspace-write 任务访问网络</span></label></div>
    {runtime.configRequirements?.requirements?.allowManagedHooksOnly ? <p className="settings-error-note">企业策略只允许 Managed Hooks。</p> : null}
    {status ? <p className="integration-note">{status}</p> : null}
  </section></div>;
}

export function ProviderSecretsSummary({ runtime }: { runtime: AppServerRuntimeController }) {
  const providers = runtime.providerDefaults?.data ?? [];
  const [statuses, setStatuses] = useState<Array<{ configured: boolean; key: string; namespace: string; secretRef: string; source: string }>>([]);
  const [namespace, setNamespace] = useState("hcode");
  const [key, setKey] = useState(providers[0]?.id ?? "deepseek");
  const [envVar, setEnvVar] = useState(providers[0]?.envKey ?? "DEEPSEEK_API_KEY");
  const [status, setStatus] = useState<string | null>(null);
  const providerSignature = providers.map((provider) => provider.id).join("|");

  async function refresh() {
    const secrets = providers.map((provider) => ({ key: provider.id, namespace: "hcode" }));
    if (!secrets.length) return setStatuses([]);
    try { setStatuses((await runtime.readSecretValueStatus({ secrets })).statuses); } catch { setStatuses([]); }
  }
  useEffect(() => { void refresh(); }, [providerSignature]);

  async function saveReference() {
    const entry = { envVar: envVar.trim(), key: key.trim(), namespace: namespace.trim() };
    if (!entry.envVar || !entry.key || !entry.namespace) return setStatus("Namespace、Key 和 Env Var 均不能为空");
    try {
      const existing = runtime.secrets?.secrets ?? [];
      const response = await runtime.saveSecrets({ secrets: [...existing.filter((item) => item.namespace !== entry.namespace || item.key !== entry.key), entry] });
      setStatus(`已保存 ${response.writtenCount} 个 Secret 引用`);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Secret 引用保存失败"); }
  }

  async function removeValue(item: { key: string; namespace: string; secretRef: string }) {
    try {
      const response = await runtime.deleteSecretValue({ key: item.key, namespace: item.namespace });
      setStatus(response.deleted ? `已删除 ${response.secretRef}` : `${response.secretRef} 不存在`);
      await refresh();
    } catch (error) { setStatus(error instanceof Error ? error.message : "Key 删除失败"); }
  }

  return <section className="settings-field-group">
    <header className="settings-card-header"><div><h2>Provider 密钥与兼容引用</h2><p>上方负责写入 API Key；这里统一查看、清除并管理环境变量兼容映射。</p></div><button type="button" onClick={() => void refresh()}>刷新</button></header>
    <SettingsDataList title="Provider Key 状态" emptyLabel="没有 Provider Secret 状态。" items={statuses.map((item) => ({ id: `${item.namespace}:${item.key}`, label: item.secretRef, meta: item.source, status: item.configured ? "configured" : "missing", badges: [item.namespace] }))} />
    {statuses.filter((item) => item.configured).map((item) => <div className="settings-inline-action" key={`${item.namespace}:${item.key}:delete`}><span>{item.secretRef}</span><button type="button" onClick={() => void removeValue(item)}>清除 Key</button></div>)}
    <div className="settings-control-grid"><label><span>Namespace</span><input value={namespace} onChange={(event) => setNamespace(event.target.value)} /></label><label><span>Key</span><input value={key} onChange={(event) => setKey(event.target.value)} /></label><label><span>Env Var</span><input value={envVar} onChange={(event) => setEnvVar(event.target.value)} /></label></div>
    <button type="button" onClick={() => void saveReference()}>保存环境变量兼容引用</button>
    {status ? <p className="integration-note">{status}</p> : null}
  </section>;
}
