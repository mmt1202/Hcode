import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import {
  applyDesktopSettings,
  desktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";

function cloneDefaults() {
  return JSON.parse(JSON.stringify(desktopSettingsDefaults)) as DesktopUserSettings;
}

function useDesktopSettingsDraft() {
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDefaults);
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
  const { loaded, settings, setSettings } = useDesktopSettingsDraft();
  const [status, setStatus] = useState<string | null>(null);

  async function chooseWorkspace() {
    const path = await window.hcodeDesktop?.selectWorkspaceDirectory?.();
    if (path) setSettings((current) => ({ ...current, general: { ...current.general, defaultWorkspace: path } }));
  }

  async function save() {
    setStatus("正在保存桌面偏好和 Runtime 默认值...");
    try {
      const saved = await writeDesktopSettings(settings);
      await Promise.all([
        writeRuntimePreference(runtime, "approval_policy", saved.general.approvalPolicy),
        writeRuntimePreference(runtime, "sandbox_mode", saved.general.sandboxMode),
        writeRuntimePreference(runtime, "web_search", saved.general.webSearch),
      ]);
      setStatus("常规设置已保存；默认工作区将在下次启动时生效");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "常规设置保存失败");
    }
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div><h2>常规偏好</h2><p>语言、Shell、启动和工作区保存在桌面配置；审批、Sandbox 和 Web Search 写入真实 Runtime 配置。</p></div>
        <button type="button" disabled={!loaded} onClick={() => void save()}>保存并应用</button>
      </header>
      <div className="settings-control-grid">
        <label><span>界面语言</span><select value={settings.general.language} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, language: event.target.value as DesktopUserSettings["general"]["language"] } }))}><option value="zh-CN">简体中文</option><option value="en-US">English</option></select></label>
        <label><span>桌面默认 Shell</span><input value={settings.general.defaultShell} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, defaultShell: event.target.value } }))} placeholder="powershell / bash / zsh" /></label>
        <label><span>默认审批模式</span><select value={settings.general.approvalPolicy} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, approvalPolicy: event.target.value as DesktopUserSettings["general"]["approvalPolicy"] } }))}><option value="untrusted">仅可信命令</option><option value="on-request">按需审批</option><option value="never">不弹审批</option></select></label>
        <label><span>默认 Sandbox</span><select value={settings.general.sandboxMode} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, sandboxMode: event.target.value as DesktopUserSettings["general"]["sandboxMode"] } }))}><option value="read-only">Read only</option><option value="workspace-write">Workspace write</option><option value="danger-full-access">Full access</option></select></label>
        <label><span>Web Search</span><select value={settings.general.webSearch} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, webSearch: event.target.value as DesktopUserSettings["general"]["webSearch"] } }))}><option value="disabled">关闭</option><option value="cached">缓存</option><option value="indexed">索引</option><option value="live">实时</option></select></label>
        <label className="settings-wide-control"><span>默认工作区</span><div className="settings-input-action"><input value={settings.general.defaultWorkspace} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, defaultWorkspace: event.target.value } }))} /><button type="button" onClick={() => void chooseWorkspace()}>选择</button><button type="button" disabled={!settings.general.defaultWorkspace.trim()} onClick={() => onOpenWorkspace(settings.general.defaultWorkspace.trim(), "transcript")}>立即打开</button></div></label>
      </div>
      <div className="settings-toggle-list">
        <label><input type="checkbox" checked={settings.general.openLastWorkspace} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, openLastWorkspace: event.target.checked } }))} /><span>启动时恢复最近工作区</span></label>
        <label><input type="checkbox" checked={settings.general.launchAtLogin} onChange={(event) => setSettings((current) => ({ ...current, general: { ...current.general, launchAtLogin: event.target.checked } }))} /><span>登录系统后启动 HCode</span></label>
      </div>
      {status ? <p className="integration-note">{status}</p> : null}
    </section>
  </div>;
}

export function AppearancePreferencesSettings() {
  const { loaded, settings, setSettings } = useDesktopSettingsDraft();
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => { if (loaded) applyDesktopSettings(settings); }, [loaded, settings]);

  async function save() {
    try {
      await writeDesktopSettings(settings);
      setStatus("外观设置已保存并立即应用");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "外观设置保存失败");
    }
  }

  function toggleStatusItem(item: string) {
    setSettings((current) => ({
      ...current,
      appearance: {
        ...current.appearance,
        statusBarItems: current.appearance.statusBarItems.includes(item)
          ? current.appearance.statusBarItems.filter((entry) => entry !== item)
          : [...current.appearance.statusBarItems, item],
      },
    }));
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>外观</h2><p>主题、字体、字号、缩放和密度会立即预览。</p></div><button type="button" disabled={!loaded} onClick={() => void save()}>保存外观</button></header>
      <div className="settings-control-grid">
        <label><span>主题</span><select value={settings.appearance.theme} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, theme: event.target.value as DesktopUserSettings["appearance"]["theme"] } }))}><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>
        <label><span>布局密度</span><select value={settings.appearance.density} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, density: event.target.value as DesktopUserSettings["appearance"]["density"] } }))}><option value="comfortable">舒适</option><option value="compact">紧凑</option></select></label>
        <label><span>界面字体</span><input value={settings.appearance.fontFamily} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, fontFamily: event.target.value } }))} /></label>
        <label><span>等宽字体</span><input value={settings.appearance.monoFontFamily} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, monoFontFamily: event.target.value } }))} /></label>
        <label><span>字号 {settings.appearance.fontSize}px</span><input type="range" min="11" max="22" value={settings.appearance.fontSize} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, fontSize: Number(event.target.value) } }))} /></label>
        <label><span>缩放 {Math.round(settings.appearance.zoom * 100)}%</span><input type="range" min="0.75" max="1.5" step="0.05" value={settings.appearance.zoom} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, zoom: Number(event.target.value) } }))} /></label>
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={settings.appearance.showStatusBar} onChange={(event) => setSettings((current) => ({ ...current, appearance: { ...current.appearance, showStatusBar: event.target.checked } }))} /><span>显示状态栏</span></label></div>
      <div className="settings-chip-row">{["runtime", "provider", "workspace", "usage", "git", "approvals"].map((item) => <button type="button" aria-pressed={settings.appearance.statusBarItems.includes(item)} key={item} onClick={() => toggleStatusItem(item)}>{item}</button>)}</div>
      {status ? <p className="integration-note">{status}</p> : null}
    </section>
  </div>;
}
