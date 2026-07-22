import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { ChoiceCards } from "../../../ui/select";
import { useT } from "../../i18n/i18n";
import { ShortcutComboDisplay } from "../../shortcuts/ShortcutComboDisplay";
import {
  comboFromKeyboardEvent,
  detectShortcutPlatform,
  formatShortcutCombo,
  resolvedShortcutCombo,
  shortcutAcceptsCombo,
  shortcutConflicts,
  shortcutDefinitions,
  type ShortcutAction,
  type ShortcutSection,
} from "../../shortcuts/keyboardShortcuts";
import {
  cloneDesktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import { useSettingsMutation } from "../useSettingsMutation";
import { SettingsDataList } from "./SettingsDataList";

const sectionOrder: ShortcutSection[] = ["global", "task", "navigation", "view"];

export function KeyboardPreferencesSettings() {
  const t = useT();
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDesktopSettingsDefaults);
  const [loaded, setLoaded] = useState(false);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const mutation = useSettingsMutation({ defaultError: t("settings.mutation.failed") });
  const platform = detectShortcutPlatform();

  useEffect(() => {
    let cancelled = false;
    void readDesktopSettings().then((value) => {
      if (!cancelled) {
        setSettings(value);
        setLoaded(true);
      }
    });
    return () => { cancelled = true; };
  }, []);

  const definitions = shortcutDefinitions();
  const conflicts = useMemo(() => shortcutConflicts(settings.keyboard.bindings, platform), [platform, settings.keyboard.bindings]);
  const actionLabels = useMemo(() => Object.fromEntries(definitions.map((definition) => [definition.action, t(definition.labelKey as never)])), [definitions, t]);

  function setBinding(action: ShortcutAction, combo: ReturnType<typeof comboFromKeyboardEvent> | null) {
    setSettings((current) => {
      const bindings = { ...current.keyboard.bindings };
      if (combo) bindings[action] = combo;
      else delete bindings[action];
      return { ...current, keyboard: { bindings } };
    });
  }

  async function save() {
    if (conflicts.length) {
      mutation.setError(t("settings.shortcuts.conflictBlocked"));
      return;
    }
    await mutation.mutate(() => writeDesktopSettings(settings), { success: t("settings.shortcuts.saved"), reload: false });
  }

  return <div className="settings-form-surface"><section className="settings-field-group">
    <header className="settings-card-header">
      <div><h2>{t("settings.shortcuts.title")}</h2><p>{t("settings.shortcuts.description")}</p></div>
      <div className="settings-button-row">
        <button type="button" disabled={mutation.busy} onClick={() => setSettings((current) => ({ ...current, keyboard: { bindings: {} } }))}>{t("settings.shortcuts.restore")}</button>
        <button type="button" disabled={!loaded || conflicts.length > 0 || mutation.busy} onClick={() => void save()}>{t("common.save")}</button>
      </div>
    </header>

    {sectionOrder.map((section) => {
      const items = definitions.filter((definition) => definition.section === section);
      return <div className="settings-shortcut-section" key={section}>
        <h3>{t(`shortcuts.section.${section}` as never)}</h3>
        <div className="settings-shortcut-list">
          {items.map((definition) => {
            const combo = resolvedShortcutCombo(definition.action, settings.keyboard.bindings, platform);
            return <label key={definition.action} className="settings-shortcut-row">
              <span className="settings-shortcut-copy"><strong>{t(definition.labelKey as never)}</strong><small>{t(definition.descriptionKey as never)}</small></span>
              <span className="settings-shortcut-recorder-wrap">
                <ShortcutComboDisplay combo={combo} platform={platform} />
                <input
                  aria-label={t(definition.labelKey as never)}
                  data-shortcut-recorder="true"
                  readOnly
                  value={formatShortcutCombo(combo, platform)}
                  disabled={definition.configurable === false || mutation.busy}
                  onFocus={() => setRecorderError(null)}
                  onKeyDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (["Backspace", "Delete"].includes(event.key)) {
                      setBinding(definition.action, null);
                      return;
                    }
                    const next = comboFromKeyboardEvent(event.nativeEvent);
                    if (!next) return;
                    if (!shortcutAcceptsCombo(definition.action, next)) {
                      setRecorderError(`${t(definition.labelKey as never)} 不支持 ${formatShortcutCombo(next, platform)}`);
                      return;
                    }
                    setRecorderError(null);
                    setBinding(definition.action, next);
                  }}
                />
              </span>
            </label>;
          })}
        </div>
      </div>;
    })}

    {recorderError ? <p className="settings-error-note">{recorderError}</p> : null}
    {conflicts.map(({ combo, actions }) => <p className="settings-error-note" key={formatShortcutCombo(combo, platform)}>{t("settings.shortcuts.conflict", { shortcut: formatShortcutCombo(combo, platform), actions: actions.map((action) => actionLabels[action]).join("、") })}</p>)}
    {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
    {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
    {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
  </section></div>;
}

export function PermissionsPreferencesSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const config = runtime.config?.config;
  const [approval, setApproval] = useState(String(config?.approval_policy ?? "on-request"));
  const [sandbox, setSandbox] = useState(String(config?.sandbox_mode ?? "workspace-write"));
  const [networkAccess, setNetworkAccess] = useState(Boolean(config?.sandbox_workspace_write?.network_access));
  const [writableRoots, setWritableRoots] = useState((config?.sandbox_workspace_write?.writable_roots ?? []).join("\n"));
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });

  useEffect(() => {
    setApproval(String(config?.approval_policy ?? "on-request"));
    setSandbox(String(config?.sandbox_mode ?? "workspace-write"));
    setNetworkAccess(Boolean(config?.sandbox_workspace_write?.network_access));
    setWritableRoots((config?.sandbox_workspace_write?.writable_roots ?? []).join("\n"));
  }, [config]);

  async function save() {
    await mutation.mutate(async () => {
      await Promise.all([
        runtime.writeConfigValue({ expectedVersion: null, filePath: null, keyPath: "approval_policy", mergeStrategy: "replace", value: approval }),
        runtime.writeConfigValue({ expectedVersion: null, filePath: null, keyPath: "sandbox_mode", mergeStrategy: "replace", value: sandbox }),
        runtime.writeConfigValue({ expectedVersion: null, filePath: null, keyPath: "sandbox_workspace_write", mergeStrategy: "replace", value: { network_access: networkAccess, writable_roots: writableRoots.split(/\r?\n/).map((root) => root.trim()).filter(Boolean) } }),
      ]);
    }, { success: "权限与 Sandbox 已保存" });
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>审批模式</h2><p>决定任务在执行命令、写入文件和访问外部资源时何时请求你的确认。</p></div><button type="button" disabled={mutation.busy} onClick={() => void save()}>保存权限</button></header>
      <ChoiceCards
        ariaLabel="审批模式"
        value={approval}
        onChange={setApproval}
        options={[
          { value: "untrusted", label: "始终请求批准", description: "所有不受信任的命令和写入操作都需要确认。", badge: "最严格", tone: "safe" },
          { value: "on-request", label: "风险操作时批准", description: "由 Runtime 识别高风险操作并按需发起审批。", badge: "推荐", tone: "default" },
          { value: "never", label: "不请求批准", description: "任务可直接执行高风险操作，请仅在可信环境使用。", badge: "高风险", tone: "danger" },
        ]}
      />
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>Sandbox 边界</h2><p>控制任务能够读取和写入的文件范围；完全访问会绕过工作区隔离。</p></div></header>
      <ChoiceCards
        ariaLabel="Sandbox 模式"
        value={sandbox}
        onChange={setSandbox}
        options={[
          { value: "read-only", label: "只读", description: "可以检查项目，但不能修改任何文件。", badge: "安全", tone: "safe" },
          { value: "workspace-write", label: "工作区写入", description: "允许修改当前项目和显式授权的额外目录。", badge: "推荐", tone: "default" },
          { value: "danger-full-access", label: "完全访问", description: "可以访问项目外目录和更多系统资源。", badge: "高风险", tone: "danger" },
        ]}
      />
      <div className="settings-control-grid settings-permission-boundaries">
        <label className="settings-wide-control"><span>额外可写目录，每行一个</span><textarea value={writableRoots} onChange={(event) => setWritableRoots(event.target.value)} placeholder="D:\\Projects\\shared\n/home/user/shared" /></label>
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={networkAccess} onChange={(event) => setNetworkAccess(event.target.checked)} /><span>允许 workspace-write 任务访问网络</span></label></div>
      {runtime.configRequirements?.requirements?.allowManagedHooksOnly ? <p className="settings-error-note">企业策略只允许 Managed Hooks。</p> : null}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
  </div>;
}

export function ProviderSecretsSummary({ runtime }: { runtime: AppServerRuntimeController }) {
  const providers = runtime.providerDefaults?.data ?? [];
  const [statuses, setStatuses] = useState<Array<{ configured: boolean; key: string; namespace: string; secretRef: string; source: string }>>([]);
  const [namespace, setNamespace] = useState("hcode");
  const [key, setKey] = useState(providers[0]?.id ?? "deepseek");
  const [envVar, setEnvVar] = useState(providers[0]?.envKey ?? "DEEPSEEK_API_KEY");
  const mutation = useSettingsMutation();
  const providerSignature = providers.map((provider) => provider.id).join("|");

  async function refresh() {
    const secrets = providers.map((provider) => ({ key: provider.id, namespace: "hcode" }));
    if (!secrets.length) return setStatuses([]);
    try { setStatuses((await runtime.readSecretValueStatus({ secrets })).statuses); } catch { setStatuses([]); }
  }
  useEffect(() => { void refresh(); }, [providerSignature]);

  async function saveReference() {
    const entry = { envVar: envVar.trim(), key: key.trim(), namespace: namespace.trim() };
    if (!entry.envVar || !entry.key || !entry.namespace) return mutation.setError("Namespace、Key 和 Env Var 均不能为空");
    await mutation.mutate(async () => {
      const existing = runtime.secrets?.secrets ?? [];
      return runtime.saveSecrets({ secrets: [...existing.filter((item) => item.namespace !== entry.namespace || item.key !== entry.key), entry] });
    }, { success: (response) => `已保存 ${response.writtenCount} 个 Secret 引用`, reload: false });
  }

  async function removeValue(item: { key: string; namespace: string; secretRef: string }) {
    await mutation.mutate(() => runtime.deleteSecretValue({ key: item.key, namespace: item.namespace }), {
      success: (response) => response.deleted ? `已删除 ${response.secretRef}` : `${response.secretRef} 不存在`,
      reload: false,
    });
    await refresh();
  }

  return <section className="settings-field-group">
    <header className="settings-card-header"><div><h2>Provider 密钥与兼容引用</h2><p>上方负责写入 API Key；这里统一查看、清除并管理环境变量兼容映射。</p></div><button type="button" disabled={mutation.busy} onClick={() => void refresh()}>刷新</button></header>
    <SettingsDataList title="Provider Key 状态" emptyLabel="没有 Provider Secret 状态。" items={statuses.map((item) => ({ id: `${item.namespace}:${item.key}`, label: item.secretRef, meta: item.source, status: item.configured ? "configured" : "missing", badges: [item.namespace] }))} />
    {statuses.filter((item) => item.configured).map((item) => <div className="settings-inline-action" key={`${item.namespace}:${item.key}:delete`}><span>{item.secretRef}</span><button type="button" disabled={mutation.busy} onClick={() => void removeValue(item)}>清除 Key</button></div>)}
    <div className="settings-control-grid"><label><span>Namespace</span><input value={namespace} onChange={(event) => setNamespace(event.target.value)} /></label><label><span>Key</span><input value={key} onChange={(event) => setKey(event.target.value)} /></label><label><span>Env Var</span><input value={envVar} onChange={(event) => setEnvVar(event.target.value)} /></label></div>
    <button type="button" disabled={mutation.busy} onClick={() => void saveReference()}>保存环境变量兼容引用</button>
    {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
    {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
  </section>;
}
