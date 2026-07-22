import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import { CONVERSATION_WIDTHS } from "../../appearance/conversationWidth";
import { STATUS_BAR_ITEM_IDS, type StatusBarItemId } from "../../appearance/statusBarItems";
import { THEME_STYLES } from "../../appearance/theme";
import { useI18n, useT, type LocalePreference } from "../../i18n/i18n";
import {
  applyDesktopSettings,
  cloneDesktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import { useSettingsMutation } from "../useSettingsMutation";

function useDesktopSettingsDraft() {
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDesktopSettingsDefaults);
  const [loaded, setLoaded] = useState(false);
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
  return { loaded, settings, setSettings };
}

async function writeRuntimePreference(runtime: AppServerRuntimeController, keyPath: string, value: JsonValue) {
  return runtime.writeConfigValue({ expectedVersion: null, filePath: null, keyPath, mergeStrategy: "replace", value });
}

export function GeneralPreferencesSettings({ onOpenWorkspace, runtime }: {
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  runtime: AppServerRuntimeController;
}) {
  const t = useT();
  const i18n = useI18n();
  const { loaded, settings, setSettings } = useDesktopSettingsDraft();
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState, defaultError: t("settings.mutation.failed") });

  async function chooseWorkspace() {
    const path = await window.hcodeDesktop?.selectWorkspaceDirectory?.();
    if (path) setSettings((current) => ({ ...current, general: { ...current.general, defaultWorkspace: path } }));
  }

  async function save() {
    await mutation.mutate(async () => {
      const saved = await writeDesktopSettings(settings);
      await Promise.all([
        writeRuntimePreference(runtime, "approval_policy", saved.general.approvalPolicy),
        writeRuntimePreference(runtime, "sandbox_mode", saved.general.sandboxMode),
        writeRuntimePreference(runtime, "web_search", saved.general.webSearch),
      ]);
      i18n.setPreference(saved.general.language);
      return saved;
    }, { success: t("settings.general.saved") });
  }

  function setLanguage(language: LocalePreference) {
    setSettings((current) => ({ ...current, general: { ...current.general, language } }));
    i18n.setPreference(language);
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div><h2>{t("settings.general.title")}</h2><p>{t("settings.general.description")}</p></div>
        <button type="button" disabled={!loaded || mutation.busy} onClick={() => void save()}>{mutation.busy ? t("settings.general.saving") : t("common.save")}</button>
      </header>
      <div className="settings-control-grid">
        <label><span>{t("settings.general.language")}</span><select value={settings.general.language} onChange={(event) => setLanguage(event.target.value as LocalePreference)}>
          <option value="system">{t("settings.general.language.system")}</option>
          <option value="zh-CN">简体中文</option>
          <option value="zh-TW">繁體中文</option>
          <option value="en-US">English</option>
        </select></label>
        <label><span>{t("settings.general.approval")}</span><select value={settings.general.approvalPolicy} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, approvalPolicy: event.target.value as DesktopUserSettings["general"]["approvalPolicy"] } }))}><option value="untrusted">untrusted</option><option value="on-request">on-request</option><option value="never">never</option></select></label>
        <label><span>{t("settings.general.sandbox")}</span><select value={settings.general.sandboxMode} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, sandboxMode: event.target.value as DesktopUserSettings["general"]["sandboxMode"] } }))}><option value="read-only">read-only</option><option value="workspace-write">workspace-write</option><option value="danger-full-access">danger-full-access</option></select></label>
        <label><span>{t("settings.general.webSearch")}</span><select value={settings.general.webSearch} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, webSearch: event.target.value as DesktopUserSettings["general"]["webSearch"] } }))}><option value="disabled">disabled</option><option value="cached">cached</option><option value="indexed">indexed</option><option value="live">live</option></select></label>
        <label className="settings-wide-control"><span>{t("settings.general.defaultWorkspace")}</span><div className="settings-input-action"><input value={settings.general.defaultWorkspace} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, defaultWorkspace: event.target.value } }))} /><button type="button" onClick={() => void chooseWorkspace()}>{t("settings.general.chooseWorkspace")}</button><button type="button" disabled={!settings.general.defaultWorkspace.trim()} onClick={() => onOpenWorkspace(settings.general.defaultWorkspace.trim(), "transcript")}>{t("settings.general.openWorkspace")}</button></div></label>
      </div>
      <div className="settings-toggle-list">
        <label><input type="checkbox" checked={settings.general.openLastWorkspace} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, openLastWorkspace: event.target.checked } }))} /><span>{t("settings.general.restoreWorkspace")}</span></label>
        <label><input type="checkbox" checked={settings.general.launchAtLogin} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, launchAtLogin: event.target.checked } }))} /><span>{t("settings.general.launchAtLogin")}</span></label>
      </div>
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
  </div>;
}

export function AppearancePreferencesSettings() {
  const t = useT();
  const { loaded, settings, setSettings } = useDesktopSettingsDraft();
  const mutation = useSettingsMutation({ defaultError: t("settings.mutation.failed") });
  useEffect(() => { if (loaded) applyDesktopSettings(settings); }, [loaded, settings]);

  async function save() {
    await mutation.mutate(() => writeDesktopSettings(settings), { success: t("settings.appearance.saved"), reload: false });
  }

  function toggleStatusBarItem(item: StatusBarItemId, enabled: boolean) {
    setSettings((current) => {
      const items = enabled
        ? [...new Set([...current.appearance.statusBarItems, item])]
        : current.appearance.statusBarItems.filter((candidate) => candidate !== item);
      return { ...current, appearance: { ...current.appearance, statusBarItems: items } };
    });
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.appearance.title")}</h2><p>{t("settings.appearance.description")}</p></div><button type="button" disabled={!loaded || mutation.busy} onClick={() => void save()}>{t("common.save")}</button></header>
      <div className="settings-control-grid">
        <label><span>{t("settings.appearance.theme")}</span><select value={settings.appearance.theme} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, theme: event.target.value as DesktopUserSettings["appearance"]["theme"] } }))}><option value="system">{t("settings.appearance.theme.system")}</option><option value="light">{t("settings.appearance.theme.light")}</option><option value="dark">{t("settings.appearance.theme.dark")}</option></select></label>
        <label><span>{t("settings.appearance.style")}</span><select value={settings.appearance.themeStyle} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, themeStyle: event.target.value as DesktopUserSettings["appearance"]["themeStyle"] } }))}>{THEME_STYLES.map((style) => <option key={style} value={style}>{style}</option>)}</select></label>
        <label><span>{t("settings.appearance.density")}</span><select value={settings.appearance.density} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, density: event.target.value as DesktopUserSettings["appearance"]["density"] } }))}><option value="comfortable">{t("settings.appearance.density.comfortable")}</option><option value="compact">{t("settings.appearance.density.compact")}</option></select></label>
        <label><span>{t("settings.appearance.conversationWidth")}</span><select value={settings.appearance.conversationWidth} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, conversationWidth: event.target.value as DesktopUserSettings["appearance"]["conversationWidth"] } }))}>{CONVERSATION_WIDTHS.map((width) => <option key={width} value={width}>{t(`settings.appearance.width.${width}` as never)}</option>)}</select></label>
        <label><span>{t("settings.appearance.font")}</span><input value={settings.appearance.fontFamily} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, fontFamily: event.target.value } }))} /></label>
        <label><span>{t("settings.appearance.monoFont")}</span><input value={settings.appearance.monoFontFamily} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, monoFontFamily: event.target.value } }))} /></label>
        <label><span>{t("settings.appearance.textSize", { size: settings.appearance.fontSize })}</span><input type="range" min="11" max="22" value={settings.appearance.fontSize} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, fontSize: Number(event.target.value) } }))} /></label>
        <label><span>{t("settings.appearance.zoom", { percent: Math.round(settings.appearance.zoom * 100) })}</span><input type="range" min="0.75" max="1.5" step="0.05" value={settings.appearance.zoom} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, zoom: Number(event.target.value) } }))} /></label>
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={settings.appearance.showStatusBar} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, showStatusBar: event.target.checked } }))} /><span>{t("settings.appearance.statusBar")}</span></label></div>
      {settings.appearance.showStatusBar ? <div className="settings-status-items">{STATUS_BAR_ITEM_IDS.map((item) => <label key={item}><input type="checkbox" checked={settings.appearance.statusBarItems.includes(item)} onChange={(event) => toggleStatusBarItem(item, event.target.checked)} /><span>{item}</span></label>)}</div> : null}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
  </div>;
}
