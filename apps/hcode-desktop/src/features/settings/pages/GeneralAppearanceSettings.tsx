import { Check, FolderOpen, Monitor, Moon, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import { CONVERSATION_WIDTHS } from "../../appearance/conversationWidth";
import { STATUS_BAR_ITEM_IDS, type StatusBarItemId } from "../../appearance/statusBarItems";
import { THEME_STYLES, type ThemePreference, type ThemeStyle } from "../../appearance/theme";
import { useI18n, useT, type LocalePreference } from "../../i18n/i18n";
import {
  applyDesktopSettings,
  cloneDesktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import { useSettingsMutation } from "../useSettingsMutation";

const THEME_STYLE_LABELS: Record<ThemeStyle, { label: string; detail: string }> = {
  graphite: { label: "Graphite", detail: "冷静中性的专业工作台" },
  aurora: { label: "Aurora", detail: "低饱和青绿色高亮" },
  slate: { label: "Slate", detail: "更偏蓝灰的代码环境" },
  carbon: { label: "Carbon", detail: "高对比黑白视觉" },
  amber: { label: "Amber", detail: "暖色提示与柔和背景" },
};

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
        <label className="settings-wide-control"><span>{t("settings.general.defaultWorkspace")}</span><div className="settings-input-action"><input value={settings.general.defaultWorkspace} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, defaultWorkspace: event.target.value } }))} placeholder="选择常用项目目录" /><button type="button" onClick={() => void chooseWorkspace()}><FolderOpen size={14} /> {t("settings.general.chooseWorkspace")}</button><button type="button" disabled={!settings.general.defaultWorkspace.trim()} onClick={() => onOpenWorkspace(settings.general.defaultWorkspace.trim(), "transcript")}>{t("settings.general.openWorkspace")}</button></div></label>
      </div>
      <div className="settings-toggle-list">
        <label><input type="checkbox" checked={settings.general.openLastWorkspace} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, openLastWorkspace: event.target.checked } }))} /><span>{t("settings.general.restoreWorkspace")}</span></label>
        <label><input type="checkbox" checked={settings.general.launchAtLogin} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, launchAtLogin: event.target.checked } }))} /><span>{t("settings.general.launchAtLogin")}</span></label>
      </div>
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>任务安全默认值</h2><p>这些值会写入 Codex Runtime，作为新任务的默认审批、沙箱和联网策略。</p></div><span className="settings-card-symbol"><ShieldCheck size={18} /></span></header>
      <div className="settings-control-grid">
        <label><span>{t("settings.general.approval")}</span><select value={settings.general.approvalPolicy} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, approvalPolicy: event.target.value as DesktopUserSettings["general"]["approvalPolicy"] } }))}><option value="untrusted">始终请求批准</option><option value="on-request">风险操作时批准</option><option value="never">不请求批准</option></select></label>
        <label><span>{t("settings.general.sandbox")}</span><select value={settings.general.sandboxMode} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, sandboxMode: event.target.value as DesktopUserSettings["general"]["sandboxMode"] } }))}><option value="read-only">只读</option><option value="workspace-write">允许写入工作区</option><option value="danger-full-access">完全访问</option></select></label>
        <label className="settings-wide-control"><span>{t("settings.general.webSearch")}</span><select value={settings.general.webSearch} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, webSearch: event.target.value as DesktopUserSettings["general"]["webSearch"] } }))}><option value="disabled">禁用</option><option value="cached">仅缓存结果</option><option value="indexed">索引搜索</option><option value="live">实时联网</option></select></label>
      </div>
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

  function updateAppearance(patch: Partial<DesktopUserSettings["appearance"]>) {
    setSettings((current) => ({ ...current, appearance: { ...current.appearance, ...patch } }));
  }

  function toggleStatusBarItem(item: StatusBarItemId, enabled: boolean) {
    setSettings((current) => {
      const items = enabled
        ? [...new Set([...current.appearance.statusBarItems, item])]
        : current.appearance.statusBarItems.filter((candidate) => candidate !== item);
      return { ...current, appearance: { ...current.appearance, statusBarItems: items } };
    });
  }

  const themeModes: Array<{ id: ThemePreference; label: string; detail: string; icon: typeof Monitor }> = [
    { id: "system", label: t("settings.appearance.theme.system"), detail: "随系统浅色或深色变化", icon: Monitor },
    { id: "light", label: t("settings.appearance.theme.light"), detail: "明亮、清晰的工作区", icon: Sun },
    { id: "dark", label: t("settings.appearance.theme.dark"), detail: "降低夜间视觉刺激", icon: Moon },
  ];

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.appearance.title")}</h2><p>{t("settings.appearance.description")}</p></div><button type="button" disabled={!loaded || mutation.busy} onClick={() => void save()}>{t("common.save")}</button></header>
      <div className="settings-choice-grid settings-choice-grid--three">
        {themeModes.map(({ detail, icon: Icon, id, label }) => <button className="settings-choice-card" aria-pressed={settings.appearance.theme === id} key={id} onClick={() => updateAppearance({ theme: id })} type="button"><span className="settings-choice-card-icon"><Icon size={18} /></span><span><strong>{label}</strong><small>{detail}</small></span>{settings.appearance.theme === id ? <Check className="settings-choice-check" size={15} /> : null}</button>)}
      </div>
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>视觉风格</h2><p>保留 HCode 的 Design Token，只切换色彩、表面层级和强调色。</p></div></header>
      <div className="settings-theme-style-grid">
        {THEME_STYLES.map((style) => <button className="settings-theme-style-card" data-theme-preview={style} aria-pressed={settings.appearance.themeStyle === style} key={style} onClick={() => updateAppearance({ themeStyle: style })} type="button"><span className="settings-theme-style-preview"><i /><i /><i /><b /></span><span><strong>{THEME_STYLE_LABELS[style].label}</strong><small>{THEME_STYLE_LABELS[style].detail}</small></span>{settings.appearance.themeStyle === style ? <Check className="settings-choice-check" size={15} /> : null}</button>)}
      </div>
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>排版与布局</h2><p>修改会实时预览；保存后同步到所有工作区和后续启动。</p></div></header>
      <div className="settings-control-grid">
        <label><span>{t("settings.appearance.font")}</span><input value={settings.appearance.fontFamily} onChange={(event) => updateAppearance({ fontFamily: event.target.value })} /></label>
        <label><span>{t("settings.appearance.monoFont")}</span><input value={settings.appearance.monoFontFamily} onChange={(event) => updateAppearance({ monoFontFamily: event.target.value })} /></label>
        <label><span>{t("settings.appearance.density")}</span><select value={settings.appearance.density} onChange={(event) => updateAppearance({ density: event.target.value as DesktopUserSettings["appearance"]["density"] })}><option value="comfortable">{t("settings.appearance.density.comfortable")}</option><option value="compact">{t("settings.appearance.density.compact")}</option></select></label>
        <label><span>{t("settings.appearance.conversationWidth")}</span><select value={settings.appearance.conversationWidth} onChange={(event) => updateAppearance({ conversationWidth: event.target.value as DesktopUserSettings["appearance"]["conversationWidth"] })}>{CONVERSATION_WIDTHS.map((width) => <option key={width} value={width}>{t(`settings.appearance.width.${width}` as never)}</option>)}</select></label>
        <label className="settings-range-field"><span>{t("settings.appearance.textSize", { size: settings.appearance.fontSize })}</span><div><input type="range" min="11" max="22" value={settings.appearance.fontSize} onChange={(event) => updateAppearance({ fontSize: Number(event.target.value) })} /><output>{settings.appearance.fontSize}px</output></div></label>
        <label className="settings-range-field"><span>{t("settings.appearance.zoom", { percent: Math.round(settings.appearance.zoom * 100) })}</span><div><input type="range" min="0.75" max="1.5" step="0.05" value={settings.appearance.zoom} onChange={(event) => updateAppearance({ zoom: Number(event.target.value) })} /><output>{Math.round(settings.appearance.zoom * 100)}%</output></div></label>
      </div>
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.appearance.statusBar")}</h2><p>选择在底部状态栏中持续显示的运行信息。</p></div></header>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={settings.appearance.showStatusBar} onChange={(event) => updateAppearance({ showStatusBar: event.target.checked })} /><span>显示状态栏</span></label></div>
      {settings.appearance.showStatusBar ? <div className="settings-status-items">{STATUS_BAR_ITEM_IDS.map((item) => <label key={item}><input type="checkbox" checked={settings.appearance.statusBarItems.includes(item)} onChange={(event) => toggleStatusBarItem(item, event.target.checked)} /><span>{item}</span></label>)}</div> : null}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
  </div>;
}
