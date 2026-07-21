import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { MemoryRuntime } from "../../memory/memoryRuntime";
import {
  desktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  type UpdateCheckResult,
  writeDesktopSettings,
} from "../desktopSettings";

function cloneDefaults() {
  return JSON.parse(JSON.stringify(desktopSettingsDefaults)) as DesktopUserSettings;
}

export function TelemetrySettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDefaults);
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => { void readDesktopSettings().then(setSettings); }, []);

  async function save() {
    setStatus("正在保存遥测与隐私设置...");
    try {
      await writeDesktopSettings(settings);
      await runtime.writeConfigValue({
        expectedVersion: null,
        filePath: null,
        keyPath: "analytics",
        mergeStrategy: "replace",
        value: {
          enabled: settings.telemetry.enabled,
          error_reports: settings.telemetry.enabled && settings.telemetry.errorReports,
          performance: settings.telemetry.enabled && settings.telemetry.performance,
          usage: settings.telemetry.enabled && settings.telemetry.usage,
        },
      });
      setStatus("遥测设置已保存；关闭总开关时所有子项均停止");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "遥测设置保存失败");
    }
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>遥测与质量数据</h2><p>默认关闭。只控制聚合错误、性能和用量信号，不上传 Prompt、文件内容、API Key 或工作区路径。</p></div><button type="button" onClick={() => void save()}>保存隐私设置</button></header>
      <div className="settings-toggle-list">
        <label><input type="checkbox" checked={settings.telemetry.enabled} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, enabled: event.target.checked } }))} /><span>启用聚合遥测</span></label>
        <label><input type="checkbox" disabled={!settings.telemetry.enabled} checked={settings.telemetry.errorReports} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, errorReports: event.target.checked } }))} /><span>发送脱敏错误分类和崩溃计数</span></label>
        <label><input type="checkbox" disabled={!settings.telemetry.enabled} checked={settings.telemetry.performance} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, performance: event.target.checked } }))} /><span>发送启动耗时和 Runtime 延迟区间</span></label>
        <label><input type="checkbox" disabled={!settings.telemetry.enabled} checked={settings.telemetry.usage} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, usage: event.target.checked } }))} /><span>发送功能使用计数，不发送内容</span></label>
      </div>
      {status ? <p className="integration-note">{status}</p> : null}
    </section>
    <section className="settings-field-group"><h2>将被收集的字段</h2><div className="settings-data-list">
      <article className="settings-data-row"><div><strong>错误信号</strong><p>错误 scope、错误类别、客户端版本、Runtime 版本和发生次数。</p></div><span>{settings.telemetry.enabled && settings.telemetry.errorReports ? "enabled" : "disabled"}</span></article>
      <article className="settings-data-row"><div><strong>性能信号</strong><p>启动、连接、工具调用的耗时区间，不包含命令和输出。</p></div><span>{settings.telemetry.enabled && settings.telemetry.performance ? "enabled" : "disabled"}</span></article>
      <article className="settings-data-row"><div><strong>用量信号</strong><p>功能调用次数、Token 聚合和缓存命中率，不包含对话正文。</p></div><span>{settings.telemetry.enabled && settings.telemetry.usage ? "enabled" : "disabled"}</span></article>
    </div></section>
  </div>;
}

export function DataExportSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const [status, setStatus] = useState<string | null>(null);
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";

  async function exportBundle(mode: "all" | "conversation" | "configuration" | "memory") {
    setStatus("正在准备导出数据...");
    try {
      const desktopSettings = await readDesktopSettings();
      let payload: unknown;
      let filename = `hcode-${mode}-${new Date().toISOString().slice(0, 10)}.json`;
      if (mode === "conversation") {
        if (!runtime.selectedThread) throw new Error("请先选择一个任务");
        payload = { thread: runtime.selectedThread, threadRead: runtime.threadRead };
      } else if (mode === "configuration") {
        payload = {
          desktopSettings,
          runtimeConfig: runtime.config,
          providerConfigToml: runtime.providerConfig?.configToml ?? null,
          botConfigToml: runtime.botConfig?.configToml ?? null,
          secretReferences: runtime.secrets?.secrets ?? [],
        };
      } else if (mode === "memory") {
        if (!workspaceRoot) throw new Error("请先选择工作区");
        const memory = new MemoryRuntime(runtime.connection.url);
        const prepared = await memory.prepareExport({ kind: "workspace", workspaceRoot }, true);
        payload = JSON.parse(prepared.json) as unknown;
        filename = prepared.filename;
      } else {
        let memory: unknown = null;
        let memoryError: string | null = null;
        if (workspaceRoot) {
          try {
            const prepared = await new MemoryRuntime(runtime.connection.url).prepareExport({ kind: "workspace", workspaceRoot }, true);
            memory = JSON.parse(prepared.json) as unknown;
          } catch (error) {
            memoryError = error instanceof Error ? error.message : "Memory 导出失败";
          }
        }
        payload = {
          desktopSettings,
          runtimeConfig: runtime.config,
          providerConfigToml: runtime.providerConfig?.configToml ?? null,
          botConfigToml: runtime.botConfig?.configToml ?? null,
          secretReferences: runtime.secrets?.secrets ?? [],
          threads: runtime.threadList?.data ?? [],
          selectedThread: runtime.selectedThread,
          selectedThreadRead: runtime.threadRead,
          memory,
          memoryError,
        };
      }
      const result = await window.hcodeDesktop?.exportDataBundle?.({ filename, payload });
      setStatus(result?.exported ? `已导出到 ${result.path}` : "已取消导出");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "数据导出失败");
    }
  }

  async function clearCache(storage: boolean) {
    setStatus("正在清理缓存...");
    try {
      const result = await window.hcodeDesktop?.clearDesktopCache?.({ cache: true, serviceWorkers: true, storage });
      setStatus(result?.cleared ? `已清理缓存${storage ? "和 Renderer 本地存储" : ""}` : "缓存清理失败");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "缓存清理失败");
    }
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>数据导出</h2><p>通过系统保存对话框写出脱敏 JSON；不会导出加密 Secret 的真实值。</p></div></header>
      <div className="settings-action-grid">
        <button type="button" onClick={() => void exportBundle("all")}><strong>导出全部 HCode 数据</strong><span>设置、配置引用、任务和当前工作区 Memory</span></button>
        <button type="button" onClick={() => void exportBundle("conversation")}><strong>导出当前任务</strong><span>当前 Thread、Turns 和运行状态</span></button>
        <button type="button" onClick={() => void exportBundle("configuration")}><strong>导出配置</strong><span>桌面设置、Runtime、Provider、Bot 和 Secret 引用</span></button>
        <button type="button" onClick={() => void exportBundle("memory")}><strong>导出 Memory</strong><span>当前工作区显式记忆，导出前二次脱敏</span></button>
      </div>
      {status ? <p className="integration-note">{status}</p> : null}
    </section>
    <section className="settings-field-group"><header className="settings-card-header"><div><h2>缓存清理</h2><p>普通清理只删除网络缓存；深度清理还会删除 Renderer 本地存储，可能重置最近工作区和本地通知。</p></div><div className="settings-button-row"><button type="button" onClick={() => void clearCache(false)}>清理网络缓存</button><button className="settings-danger-button" type="button" onClick={() => void clearCache(true)}>深度清理</button></div></header></section>
  </div>;
}

export function UpdateSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDefaults);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [downloadPath, setDownloadPath] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => { void readDesktopSettings().then(setSettings); }, []);

  async function save() {
    try {
      await writeDesktopSettings(settings);
      setStatus("更新通道和清单地址已保存");
    } catch (error) { setStatus(error instanceof Error ? error.message : "更新设置保存失败"); }
  }

  async function check() {
    setStatus("正在检查签名发布清单...");
    try {
      const checked = await window.hcodeDesktop?.updateCheck?.({ channel: settings.updates.channel, manifestUrl: settings.updates.manifestUrl });
      if (!checked) throw new Error("桌面壳未提供更新能力");
      setResult(checked);
      setDownloadPath(null);
      setStatus(checked.status === "available" ? `发现 HCode ${checked.latestVersion}` : checked.status === "current" ? "当前已经是最新版本" : "请先配置 HTTPS 更新清单 URL");
      if (checked.status === "available" && checked.artifact && settings.updates.autoDownload) await download(checked);
    } catch (error) { setStatus(error instanceof Error ? error.message : "更新检查失败"); }
  }

  async function download(update = result) {
    if (!update?.artifact) return setStatus("更新清单没有可下载的校验包");
    setStatus("正在下载并校验 SHA-512...");
    try {
      const downloaded = await window.hcodeDesktop?.updateDownload?.(update.artifact);
      if (!downloaded) throw new Error("桌面壳未提供下载能力");
      setDownloadPath(downloaded.path);
      setStatus(`更新包已下载并校验：${downloaded.path}`);
    } catch (error) { setStatus(error instanceof Error ? error.message : "更新包下载失败"); }
  }

  async function install() {
    if (!downloadPath) return setStatus("请先下载并校验更新包");
    setStatus("正在创建升级检查点并启动安装包...");
    try {
      await window.hcodeDesktop?.createUpgradeCheckpoint?.({ currentVersion: result?.currentVersion, targetVersion: result?.latestVersion, channel: settings.updates.channel });
      await window.hcodeDesktop?.updateInstall?.(downloadPath);
      setStatus("安装包已启动；请按系统安装器完成升级");
    } catch (error) { setStatus(error instanceof Error ? error.message : "更新安装失败"); }
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>更新</h2><p>从 HTTPS 发布清单检查版本，下载后验证 SHA-512，安装前创建升级检查点。</p></div><div className="settings-button-row"><button type="button" onClick={() => void save()}>保存</button><button type="button" onClick={() => void check()}>检查更新</button></div></header>
      <div className="settings-control-grid">
        <label><span>更新通道</span><select value={settings.updates.channel} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, channel: event.target.value as DesktopUserSettings["updates"]["channel"] } }))}><option value="stable">Stable</option><option value="beta">Beta</option><option value="canary">Canary</option></select></label>
        <label className="settings-wide-control"><span>更新清单 HTTPS URL</span><input value={settings.updates.manifestUrl} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, manifestUrl: event.target.value } }))} placeholder="https://updates.example.com/stable/latest.yml" /></label>
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={settings.updates.autoCheck} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, autoCheck: event.target.checked } }))} /><span>启动后自动检查</span></label><label><input type="checkbox" checked={settings.updates.autoDownload} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, autoDownload: event.target.checked } }))} /><span>发现更新后自动下载并校验</span></label></div>
      {status ? <p className="integration-note">{status}</p> : null}
    </section>
    {result ? <section className="settings-field-group"><h2>检查结果</h2><div className="settings-metric-row"><div><span>当前版本</span><strong>{result.currentVersion}</strong></div><div><span>最新版本</span><strong>{result.latestVersion ?? "--"}</strong></div><div><span>通道</span><strong>{result.channel}</strong></div><div><span>状态</span><strong>{result.status}</strong></div></div>{result.releaseNotes ? <pre className="settings-code-block">{result.releaseNotes}</pre> : null}<div className="settings-button-row"><button type="button" disabled={!result.artifact} onClick={() => void download()}>下载并校验</button><button type="button" disabled={!downloadPath} onClick={() => void install()}>安装更新</button>{downloadPath ? <button type="button" onClick={() => window.hcodeDesktop?.showItemInFolder?.(downloadPath)}>在文件夹中显示</button> : null}</div></section> : null}
    <section className="settings-field-group"><h2>Runtime 状态</h2><p className="integration-note">App-server：{runtime.connection.userAgent ?? "未连接"} · Desktop：{runtime.connection.desktopRuntime?.appVersion ?? "未返回"}</p></section>
  </div>;
}
