import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SegmentedControl } from "../../../ui/select";
import { useT } from "../../i18n/i18n";
import { MemoryRuntime } from "../../memory/memoryRuntime";
import { useUpdater } from "../../update/useUpdater";
import {
  cloneDesktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import { useSettingsMutation } from "../useSettingsMutation";

export function TelemetrySettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDesktopSettingsDefaults);
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  useEffect(() => { void readDesktopSettings().then(setSettings); }, []);

  async function save() {
    await mutation.mutate(async () => {
      await writeDesktopSettings(settings);
      await runtime.writeConfigValue({ expectedVersion: null, filePath: null, keyPath: "analytics", mergeStrategy: "replace", value: { enabled: settings.telemetry.enabled } });
    }, { success: "遥测总开关已写入 Runtime；分类开关已保存为桌面端采集策略" });
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>遥测与质量数据</h2><p>默认关闭。Runtime 使用正式 analytics.enabled 总开关，桌面端分类策略决定允许采集哪些聚合信号。</p></div><button type="button" disabled={mutation.busy} onClick={() => void save()}>保存隐私设置</button></header>
      <div className="settings-toggle-list">
        <label><input type="checkbox" checked={settings.telemetry.enabled} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, enabled: event.target.checked } }))} /><span>启用聚合遥测</span></label>
        <label><input type="checkbox" disabled={!settings.telemetry.enabled} checked={settings.telemetry.errorReports} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, errorReports: event.target.checked } }))} /><span>允许脱敏错误分类和崩溃计数</span></label>
        <label><input type="checkbox" disabled={!settings.telemetry.enabled} checked={settings.telemetry.performance} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, performance: event.target.checked } }))} /><span>允许启动耗时和 Runtime 延迟区间</span></label>
        <label><input type="checkbox" disabled={!settings.telemetry.enabled} checked={settings.telemetry.usage} onChange={(event) => setSettings((current) => ({ ...current, telemetry: { ...current.telemetry, usage: event.target.checked } }))} /><span>允许功能使用计数和 Token 聚合</span></label>
      </div>
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
    <section className="settings-field-group"><h2>允许采集的字段</h2><div className="settings-data-list">
      <article className="settings-data-row"><div><strong>错误信号</strong><p>错误 scope、错误类别、客户端版本、Runtime 版本和发生次数；不含错误正文。</p></div><span>{settings.telemetry.enabled && settings.telemetry.errorReports ? "enabled" : "disabled"}</span></article>
      <article className="settings-data-row"><div><strong>性能信号</strong><p>启动、连接、工具调用的耗时区间；不含命令和输出。</p></div><span>{settings.telemetry.enabled && settings.telemetry.performance ? "enabled" : "disabled"}</span></article>
      <article className="settings-data-row"><div><strong>用量信号</strong><p>功能调用次数、Token 聚合和缓存命中率；不含对话正文。</p></div><span>{settings.telemetry.enabled && settings.telemetry.usage ? "enabled" : "disabled"}</span></article>
    </div><p className="integration-note">无论开关状态如何，桌面端策略都禁止采集 Prompt、文件内容、API Key 和完整工作区路径。</p></section>
  </div>;
}

export function DataExportSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const mutation = useSettingsMutation();
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";

  async function exportBundle(mode: "all" | "conversation" | "configuration" | "memory") {
    await mutation.mutate(async () => {
      const desktopSettings = await readDesktopSettings();
      let payload: unknown;
      let filename = `hcode-${mode}-${new Date().toISOString().slice(0, 10)}.json`;
      if (mode === "conversation") {
        if (!runtime.selectedThread) throw new Error("请先选择一个任务");
        payload = { thread: runtime.selectedThread, threadRead: runtime.threadRead };
      } else if (mode === "configuration") {
        payload = { desktopSettings, runtimeConfig: runtime.config, providerConfigToml: runtime.providerConfig?.configToml ?? null, botConfigToml: runtime.botConfig?.configToml ?? null, secretReferences: runtime.secrets?.secrets ?? [] };
      } else if (mode === "memory") {
        if (!workspaceRoot) throw new Error("请先选择工作区");
        const prepared = await new MemoryRuntime(runtime.connection.url).prepareExport({ kind: "workspace", workspaceRoot }, true);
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
        payload = { desktopSettings, runtimeConfig: runtime.config, providerConfigToml: runtime.providerConfig?.configToml ?? null, botConfigToml: runtime.botConfig?.configToml ?? null, secretReferences: runtime.secrets?.secrets ?? [], threads: runtime.threadList?.data ?? [], selectedThread: runtime.selectedThread, selectedThreadRead: runtime.threadRead, memory, memoryError };
      }
      return window.hcodeDesktop?.exportDataBundle?.({ filename, payload });
    }, { success: (result) => result?.exported ? `已导出到 ${result.path}` : "已取消导出", reload: false });
  }

  async function clearCache(storage: boolean) {
    await mutation.mutate(() => window.hcodeDesktop?.clearDesktopCache?.({ cache: true, serviceWorkers: true, storage }) ?? Promise.reject(new Error("桌面壳未提供缓存清理能力")), {
      success: (result) => result.cleared ? `已清理缓存${storage ? "和 Renderer 本地存储" : ""}` : "缓存清理失败",
      reload: false,
    });
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>数据导出</h2><p>通过系统保存对话框写出脱敏 JSON；不会导出本机加密 Secret 的真实值。</p></div></header>
      <div className="settings-action-grid">
        <button type="button" disabled={mutation.busy} onClick={() => void exportBundle("all")}><strong>导出全部 HCode 数据</strong><span>设置、配置引用、任务和当前工作区 Memory</span></button>
        <button type="button" disabled={mutation.busy} onClick={() => void exportBundle("conversation")}><strong>导出当前任务</strong><span>当前 Thread、Turns 和运行状态</span></button>
        <button type="button" disabled={mutation.busy} onClick={() => void exportBundle("configuration")}><strong>导出配置</strong><span>桌面设置、Runtime、Provider、Bot 和 Secret 引用</span></button>
        <button type="button" disabled={mutation.busy} onClick={() => void exportBundle("memory")}><strong>导出 Memory</strong><span>当前工作区显式记忆，导出前二次脱敏</span></button>
      </div>
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
    <section className="settings-field-group"><header className="settings-card-header"><div><h2>缓存清理</h2><p>普通清理只删除网络缓存；深度清理还会删除 Renderer 本地存储，可能重置最近工作区和本地通知。</p></div><div className="settings-button-row"><button type="button" disabled={mutation.busy} onClick={() => void clearCache(false)}>清理网络缓存</button><button className="settings-danger-button" type="button" disabled={mutation.busy} onClick={() => void clearCache(true)}>深度清理</button></div></header></section>
  </div>;
}

export function UpdateSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const t = useT();
  const updater = useUpdater();
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDesktopSettingsDefaults);
  const mutation = useSettingsMutation();
  useEffect(() => { void readDesktopSettings().then(setSettings); }, []);

  async function save() {
    await mutation.mutate(() => writeDesktopSettings(settings), { success: "更新通道和清单地址已保存", reload: false });
  }

  async function check() {
    const result = await updater.check({ channel: settings.updates.channel, manifestUrl: settings.updates.manifestUrl });
    if (result?.status === "available" && settings.updates.autoDownload) await updater.download(result);
  }

  async function install() {
    const status = updater.status;
    const info = "info" in status ? status.info : null;
    await mutation.mutate(async () => {
      const checkpoint = await window.hcodeDesktop?.createUpgradeCheckpoint?.({ currentVersion: info?.currentVersion, targetVersion: info?.latestVersion, channel: settings.updates.channel });
      if (!checkpoint?.path) throw new Error("无法创建升级检查点");
      if (!(await updater.install())) throw new Error("更新安装程序启动失败");
    }, { reload: false });
  }

  const status = updater.status;
  const info = "info" in status ? status.info : null;
  const downloadedPath = status.kind === "downloaded" || status.kind === "installing" ? status.path : "";
  const statusText = status.kind === "idle" ? null
    : status.kind === "checking" ? t("settings.update.checking")
    : status.kind === "notConfigured" ? t("settings.update.notConfigured")
    : status.kind === "upToDate" ? t("settings.update.current")
    : status.kind === "available" ? t("settings.update.available", { version: status.info.latestVersion ?? "" })
    : status.kind === "downloading" ? t("settings.update.downloading", { received: status.received, total: status.total || "?" })
    : status.kind === "verifying" ? t("settings.update.verifying")
    : status.kind === "downloaded" ? t("settings.update.downloaded")
    : status.kind === "installing" ? t("settings.update.installing")
    : status.kind === "done" ? "安装程序已启动"
    : status.message;

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.update.title")}</h2><p>从 HTTPS 发布清单检查版本，下载时显示进度，完成后验证大小和 SHA-512，安装前创建升级检查点。</p></div><div className="settings-button-row"><button type="button" disabled={mutation.busy} onClick={() => void save()}>{t("common.save")}</button><button type="button" disabled={status.kind === "checking" || status.kind === "downloading" || status.kind === "verifying"} onClick={() => void check()}>{t("settings.update.check")}</button></div></header>
      <div className="settings-control-grid">
        <div className="settings-control-field"><span>更新通道</span><SegmentedControl value={settings.updates.channel} onChange={(channel) => setSettings((current) => ({ ...current, updates: { ...current.updates, channel } }))} options={[
          { value: "stable", label: "Stable", description: "稳定版本" },
          { value: "beta", label: "Beta", description: "提前体验" },
          { value: "canary", label: "Canary", description: "每日构建" },
        ]} /></div>
        <label className="settings-wide-control"><span>更新清单 HTTPS URL</span><input value={settings.updates.manifestUrl} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, manifestUrl: event.target.value } }))} placeholder="https://updates.example.com/stable/latest.yml" /></label>
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={settings.updates.autoCheck} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, autoCheck: event.target.checked } }))} /><span>启动后自动检查</span></label><label><input type="checkbox" checked={settings.updates.autoDownload} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, autoDownload: event.target.checked } }))} /><span>发现更新后自动下载并校验</span></label></div>
      {status.kind === "downloading" && status.total > 0 ? <progress max={status.total} value={status.received} /> : null}
      {statusText ? <p className={status.kind === "error" ? "settings-error-note" : "integration-note"}>{statusText}</p> : null}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>
    {info ? <section className="settings-field-group"><h2>检查结果</h2><div className="settings-metric-row"><div><span>当前版本</span><strong>{info.currentVersion}</strong></div><div><span>最新版本</span><strong>{info.latestVersion ?? "--"}</strong></div><div><span>通道</span><strong>{info.channel}</strong></div><div><span>状态</span><strong>{info.status}</strong></div></div>{info.releaseNotes ? <pre className="settings-code-block">{info.releaseNotes}</pre> : null}<div className="settings-button-row"><button type="button" disabled={!info.artifact || status.kind === "downloading" || status.kind === "verifying"} onClick={() => void updater.download(info)}>{t("settings.update.download")}</button><button type="button" disabled={status.kind !== "downloaded" || mutation.busy} onClick={() => void install()}>{t("settings.update.install")}</button>{downloadedPath ? <button type="button" onClick={() => void window.hcodeDesktop?.showItemInFolder?.(downloadedPath)}>在文件夹中显示</button> : null}</div></section> : null}
    <section className="settings-field-group"><h2>Runtime 状态</h2><p className="integration-note">App-server：{runtime.connection.userAgent ?? "未连接"} · Desktop：{runtime.connection.desktopRuntime?.appVersion ?? "未返回"}</p></section>
  </div>;
}
