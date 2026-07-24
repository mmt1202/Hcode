import { Check, FolderOpen, Monitor, Moon, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import { HCodeSelect, SegmentedControl, type HCodeSelectOption } from "../../../ui/select";
import { CONVERSATION_WIDTHS } from "../../appearance/conversationWidth";
import { STATUS_BAR_ITEM_IDS, type StatusBarItemId } from "../../appearance/statusBarItems";
import { THEME_STYLES, type ThemePreference, type ThemeStyle } from "../../appearance/theme";
import { resolveExecutionMode } from "../../composer/composerOrchestration";
import { useI18n, useT, type LocalePreference } from "../../i18n/i18n";
import {
  applyDesktopSettings,
  cloneDesktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import {
  applyExecutionModeToGeneral,
  ExecutionModePicker,
  executionModeFromGeneral,
} from "../ExecutionModeSettings";
import {
  areAnyConfigKeysManaged,
  isConfigKeyManaged,
} from "../settingsOrigin";
import { useRegisterSettingsPageState } from "../SettingsWorkbench";
import { useSettingsMutation } from "../useSettingsMutation";

const THEME_STYLE_LABELS: Record<ThemeStyle, { label: string; detail: string }> = {
  graphite: { label: "Graphite", detail: "冷静中性的专业工作台" },
  aurora: { label: "Aurora", detail: "低饱和青绿色高亮" },
  slate: { label: "Slate", detail: "更偏蓝灰的代码环境" },
  carbon: { label: "Carbon", detail: "高对比黑白视觉" },
  amber: { label: "Amber", detail: "暖色提示与柔和背景" },
};

const webSearchOptions: HCodeSelectOption<DesktopUserSettings["general"]["webSearch"]>[] = [
  { value: "disabled", label: "禁用", description: "任务不能使用 Web Search" },
  { value: "cached", label: "仅缓存结果", description: "只读取已有搜索缓存" },
  { value: "indexed", label: "索引搜索", description: "使用索引结果，不发起实时网络请求" },
  { value: "live", label: "实时联网", description: "允许发起实时搜索请求", badge: "在线" },
];

const shellOptions: HCodeSelectOption<string>[] = [
  { value: "powershell", label: "PowerShell", description: "Windows 推荐 Shell" },
  { value: "pwsh", label: "PowerShell 7", description: "使用 pwsh 可执行文件" },
  { value: "cmd", label: "Command Prompt", description: "Windows cmd.exe" },
  { value: "bash", label: "Bash", description: "macOS、Linux、Git Bash 或 WSL" },
  { value: "zsh", label: "Zsh", description: "macOS 和 Unix 常用 Shell" },
];

function normalizeWebSearch(value: unknown, fallback: DesktopUserSettings["general"]["webSearch"]): DesktopUserSettings["general"]["webSearch"] {
  return value === "disabled" || value === "cached" || value === "indexed" || value === "live" ? value : fallback;
}

function useDesktopSettingsDraft() {
  const defaults = cloneDesktopSettingsDefaults();
  const [settings, setSettings] = useState<DesktopUserSettings>(defaults);
  const [savedSettings, setSavedSettings] = useState<DesktopUserSettings>(defaults);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void readDesktopSettings().then((value) => {
      if (!cancelled) {
        setSettings(value);
        setSavedSettings(value);
        setLoaded(true);
      }
    });
    return () => { cancelled = true; };
  }, []);
  return { loaded, savedSettings, setSavedSettings, settings, setSettings };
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
  const { loaded, savedSettings, setSavedSettings, settings, setSettings } = useDesktopSettingsDraft();
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState, defaultError: t("settings.mutation.failed") });
  const dirty = loaded && JSON.stringify(settings.general) !== JSON.stringify(savedSettings.general);
  const origins = runtime.config?.origins;
  const modeLocked = areAnyConfigKeysManaged(["approval_policy", "sandbox_mode"], origins);
  const webSearchLocked = isConfigKeyManaged("web_search", origins);
  const executionMode = modeLocked
    ? resolveExecutionMode(runtime.config?.config.approval_policy, runtime.config?.config.sandbox_mode)
    : executionModeFromGeneral(settings.general);
  const webSearchValue = webSearchLocked
    ? normalizeWebSearch(runtime.config?.config.web_search, settings.general.webSearch)
    : settings.general.webSearch;
  const languageOptions: HCodeSelectOption<LocalePreference>[] = [
    { value: "system", label: t("settings.general.language.system"), description: "跟随当前操作系统语言" },
    { value: "zh-CN", label: "简体中文", description: "中国大陆简体中文" },
    { value: "zh-TW", label: "繁體中文", description: "繁體中文介面" },
    { value: "en-US", label: "English", description: "English interface" },
  ];

  async function chooseWorkspace() {
    const path = await window.hcodeDesktop?.selectWorkspaceDirectory?.();
    if (path) setSettings((current) => ({ ...current, general: { ...current.general, defaultWorkspace: path } }));
  }

  async function save(): Promise<boolean> {
    const saved = await mutation.mutate(async () => {
      const next = await writeDesktopSettings(settings);
      const writes: Array<Promise<unknown>> = [];
      if (!modeLocked) {
        writes.push(
          writeRuntimePreference(runtime, "approval_policy", next.general.approvalPolicy),
          writeRuntimePreference(runtime, "sandbox_mode", next.general.sandboxMode),
        );
      }
      if (!webSearchLocked) writes.push(writeRuntimePreference(runtime, "web_search", next.general.webSearch));
      await Promise.all(writes);
      i18n.setPreference(next.general.language);
      return next;
    }, { success: t("settings.general.saved") });
    if (!saved) return false;
    setSavedSettings(saved);
    setSettings(saved);
    return true;
  }

  function reset() {
    setSettings(savedSettings);
    i18n.setPreference(savedSettings.general.language);
    mutation.clearFeedback();
  }

  function setLanguage(language: LocalePreference) {
    setSettings((current) => ({ ...current, general: { ...current.general, language } }));
    i18n.setPreference(language);
  }

  useRegisterSettingsPageState({
    pageId: "general",
    dirty,
    saving: mutation.busy,
    save,
    reset,
  });

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div><h2>{t("settings.general.title")}</h2><p>{t("settings.general.description")}</p></div>
        <span className="settings-state-pill">{dirty ? "未保存" : "已同步"}</span>
      </header>
      <div className="settings-control-grid">
        <div className="settings-control-field" data-setting-id="general.language" tabIndex={-1}><span>{t("settings.general.language")}</span><HCodeSelect ariaLabel={t("settings.general.language")} value={settings.general.language} options={languageOptions} onChange={setLanguage} /></div>
        <div className="settings-control-field" data-setting-id="general.defaultShell" tabIndex={-1}><span>默认 Shell</span><HCodeSelect searchable ariaLabel="默认 Shell" value={settings.general.defaultShell} options={shellOptions} onChange={(defaultShell) => setSettings((current) => ({ ...current, general: { ...current.general, defaultShell } }))} /></div>
        <label className="settings-wide-control" data-setting-id="general.defaultWorkspace" tabIndex={-1}><span>{t("settings.general.defaultWorkspace")}</span><div className="settings-input-action"><input value={settings.general.defaultWorkspace} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, defaultWorkspace: event.target.value } }))} placeholder="选择常用项目目录" /><button type="button" onClick={() => void chooseWorkspace()}><FolderOpen size={14} /> {t("settings.general.chooseWorkspace")}</button><button type="button" disabled={!settings.general.defaultWorkspace.trim()} onClick={() => onOpenWorkspace(settings.general.defaultWorkspace.trim(), "transcript")}>{t("settings.general.openWorkspace")}</button></div></label>
      </div>
      <div className="settings-toggle-list">
        <label data-setting-id="general.openLastWorkspace" tabIndex={-1}><input type="checkbox" checked={settings.general.openLastWorkspace} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, openLastWorkspace: event.target.checked } }))} /><span>{t("settings.general.restoreWorkspace")}</span></label>
        <label data-setting-id="general.launchAtLogin" tabIndex={-1}><input type="checkbox" checked={settings.general.launchAtLogin} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, launchAtLogin: event.target.checked } }))} /><span>{t("settings.general.launchAtLogin")}</span></label>
      </div>
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>

    <section className="settings-field-group" data-setting-id="general.executionDefaults" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>默认执行模式</h2><p>用一个模式同时控制新任务的审批行为和文件访问边界；更细的网络与目录规则在“权限与审批”中配置。</p></div><span className="settings-state-pill">{modeLocked ? "企业策略" : "默认策略"}</span></header>
      <ExecutionModePicker
        ariaLabel="默认执行模式"
        disabled={modeLocked}
        value={executionMode}
        onChange={(mode) => setSettings((current) => ({
          ...current,
          general: applyExecutionModeToGeneral(current.general, mode),
        }))}
      />
      {modeLocked ? <p className="settings-warning-note">审批和文件访问边界由企业托管配置决定。</p> : null}
      <div className="settings-control-grid settings-advanced-only" data-setting-id="permissions.network" tabIndex={-1}>
        <div className="settings-control-field settings-wide-control"><span>{t("settings.general.webSearch")}</span><HCodeSelect disabled={webSearchLocked} value={webSearchValue} options={webSearchOptions} onChange={(webSearch) => setSettings((current) => ({ ...current, general: { ...current.general, webSearch } }))} /></div>
      </div>
      {webSearchLocked ? <p className="settings-warning-note settings-advanced-only">Web Search 策略由企业托管配置决定。</p> : null}
    </section>
  </div>;
}

export function AppearancePreferencesSettings() {
  const t = useT();
  const { loaded, savedSettings, setSavedSettings, settings, setSettings } = useDesktopSettingsDraft();
  const mutation = useSettingsMutation({ defaultError: t("settings.mutation.failed") });
  const dirty = loaded && JSON.stringify(settings.appearance) !== JSON.stringify(savedSettings.appearance);
  useEffect(() => { if (loaded) applyDesktopSettings(settings); }, [loaded, settings]);

  async function save(): Promise<boolean> {
    const saved = await mutation.mutate(() => writeDesktopSettings(settings), { success: t("settings.appearance.saved"), reload: false });
    if (!saved) return false;
    setSavedSettings(saved);
    setSettings(saved);
    return true;
  }

  function reset() {
    setSettings(savedSettings);
    mutation.clearFeedback();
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

  useRegisterSettingsPageState({
    pageId: "appearance",
    dirty,
    saving: mutation.busy,
    save,
    reset,
  });

  const themeModes: Array<{ id: ThemePreference; label: string; detail: string; icon: typeof Monitor }> = [
    { id: "system", label: t("settings.appearance.theme.system"), detail: "随系统浅色或深色变化", icon: Monitor },
    { id: "light", label: t("settings.appearance.theme.light"), detail: "明亮、清晰的工作区", icon: Sun },
    { id: "dark", label: t("settings.appearance.theme.dark"), detail: "降低夜间视觉刺激", icon: Moon },
  ];

  return <div className="settings-form-surface">
    <section className="settings-field-group" data-setting-id="appearance.theme" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>{t("settings.appearance.title")}</h2><p>{t("settings.appearance.description")}</p></div><span className="settings-state-pill">{dirty ? "未保存" : "已同步"}</span></header>
      <div className="settings-choice-grid settings-choice-grid--three">
        {themeModes.map(({ detail, icon: Icon, id, label }) => <button className="settings-choice-card" aria-pressed={settings.appearance.theme === id} key={id} onClick={() => updateAppearance({ theme: id })} type="button"><span className="settings-choice-card-icon"><Icon size={18} /></span><span><strong>{label}</strong><small>{detail}</small></span>{settings.appearance.theme === id ? <Check className="settings-choice-check" size={15} /> : null}</button>)}
      </div>
    </section>

    <section className="settings-field-group" data-setting-id="appearance.themeStyle" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>视觉风格</h2><p>保留 HCode 的 Design Token，只切换色彩、表面层级和强调色。</p></div></header>
      <div className="settings-theme-style-grid">
        {THEME_STYLES.map((style) => <button className="settings-theme-style-card" data-theme-preview={style} aria-pressed={settings.appearance.themeStyle === style} key={style} onClick={() => updateAppearance({ themeStyle: style })} type="button"><span className="settings-theme-style-preview"><i /><i /><i /><b /></span><span><strong>{THEME_STYLE_LABELS[style].label}</strong><small>{THEME_STYLE_LABELS[style].detail}</small></span>{settings.appearance.themeStyle === style ? <Check className="settings-choice-check" size={15} /> : null}</button>)}
      </div>
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>排版与布局</h2><p>修改会实时预览；保存后同步到所有工作区和后续启动。</p></div></header>
      <div className="settings-control-grid">
        <label data-setting-id="appearance.fontFamily" tabIndex={-1}><span>{t("settings.appearance.font")}</span><input value={settings.appearance.fontFamily} onChange={(event) => updateAppearance({ fontFamily: event.target.value })} /></label>
        <label data-setting-id="appearance.monoFontFamily" tabIndex={-1}><span>{t("settings.appearance.monoFont")}</span><input value={settings.appearance.monoFontFamily} onChange={(event) => updateAppearance({ monoFontFamily: event.target.value })} /></label>
        <div className="settings-control-field" data-setting-id="appearance.density" tabIndex={-1}><span>{t("settings.appearance.density")}</span><SegmentedControl value={settings.appearance.density} options={[{ value: "comfortable", label: t("settings.appearance.density.comfortable") }, { value: "compact", label: t("settings.appearance.density.compact") }]} onChange={(density) => updateAppearance({ density })} /></div>
        <div className="settings-control-field" data-setting-id="appearance.conversationWidth" tabIndex={-1}><span>{t("settings.appearance.conversationWidth")}</span><SegmentedControl value={settings.appearance.conversationWidth} options={CONVERSATION_WIDTHS.map((width) => ({ value: width, label: t(`settings.appearance.width.${width}` as never) }))} onChange={(conversationWidth) => updateAppearance({ conversationWidth })} /></div>
        <label className="settings-range-field" data-setting-id="appearance.fontSize" tabIndex={-1}><span>{t("settings.appearance.textSize", { size: settings.appearance.fontSize })}</span><div><input type="range" min="11" max="22" value={settings.appearance.fontSize} onChange={(event) => updateAppearance({ fontSize: Number(event.target.value) })} /><output>{settings.appearance.fontSize}px</output></div></label>
        <label className="settings-range-field" data-setting-id="appearance.zoom" tabIndex={-1}><span>{t("settings.appearance.zoom", { percent: Math.round(settings.appearance.zoom * 100) })}</span><div><input type="range" min="0.75" max="1.5" step="0.05" value={settings.appearance.zoom} onChange={(event) => updateAppearance({ zoom: Number(event.target.value) })} /><output>{Math.round(settings.appearance.zoom * 100)}%</output></div></label>
      </div>
    </section>

    <section className="settings-field-group" data-setting-id="appearance.statusBar" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>{t("settings.appearance.statusBar")}</h2><p>选择在底部状态栏中持续显示的运行信息。</p></div></header>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={settings.appearance.showStatusBar} onChange={(event) => updateAppearance({ showStatusBar: event.target.checked })} /><span>显示状态栏</span></label></div>
      {settings.appearance.showStatusBar ? <div className="settings-status-items">{STATUS_BAR_ITEM_IDS.map((item) => <label key={item}><input type="checkbox" checked={settings.appearance.statusBarItems.includes(item)} onChange={(event) => toggleStatusBarItem(item, event.target.checked)} /><span>{item}</span></label>)}</div> : null}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
  </div>;
}
