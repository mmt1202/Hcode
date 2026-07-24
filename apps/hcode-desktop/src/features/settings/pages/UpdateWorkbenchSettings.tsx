import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, FileDown, FolderOpen, PackageCheck, RefreshCw, Rocket, Save, ShieldCheck } from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SegmentedControl } from "../../../ui/select";
import { useUpdater } from "../../update/useUpdater";
import {
  cloneDesktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
  writeDesktopSettings,
} from "../desktopSettings";
import { useSettingsWorkbench } from "../SettingsWorkbench";
import { useSettingsMutation } from "../useSettingsMutation";
import { formatArtifactSize, updateProgressPercent, updateStages, validUpdateManifestUrl } from "./updateSettingsModel";
import "../settingsUpdateWorkbench.css";

export function UpdateWorkbenchSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const updater = useUpdater();
  const { advancedMode } = useSettingsWorkbench();
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDesktopSettingsDefaults);
  const mutation = useSettingsMutation();
  useEffect(() => { void readDesktopSettings().then(setSettings); }, []);
  const status = updater.status;
  const info = "info" in status ? status.info : null;
  const progress = updateProgressPercent(status);
  const stages = useMemo(() => updateStages(status), [status]);
  const downloadedPath = status.kind === "downloaded" || status.kind === "installing" ? status.path : "";
  const active = ["checking", "downloading", "verifying", "installing"].includes(status.kind);

  const statusText = status.kind === "idle" ? "等待检查"
    : status.kind === "checking" ? "正在读取并验证更新清单"
    : status.kind === "notConfigured" ? "尚未配置更新服务"
    : status.kind === "upToDate" ? `当前已是最新版本 ${status.current}`
    : status.kind === "available" ? `发现新版本 ${status.info.latestVersion ?? "未知"}`
    : status.kind === "downloading" ? `正在下载 ${progress ?? 0}%`
    : status.kind === "verifying" ? "正在验证文件大小与 SHA-512"
    : status.kind === "downloaded" ? "更新包已下载并通过校验"
    : status.kind === "installing" ? "正在启动安装程序"
    : status.kind === "done" ? "安装程序已启动"
    : status.message;

  async function save() {
    mutation.clearFeedback();
    if (!validUpdateManifestUrl(settings.updates.manifestUrl)) return mutation.setError("更新清单必须使用 HTTPS URL，或留空表示暂不配置");
    await mutation.mutate(async () => {
      const saved = await writeDesktopSettings(settings);
      setSettings(saved);
    }, { success: advancedMode ? "更新通道、自动策略和清单地址已保存" : "更新通道和自动策略已保存", reload: false });
  }

  async function check() {
    mutation.clearFeedback();
    if (!validUpdateManifestUrl(settings.updates.manifestUrl)) return mutation.setError("更新清单必须使用 HTTPS URL");
    const result = await updater.check({ channel: settings.updates.channel, manifestUrl: settings.updates.manifestUrl });
    if (result?.status === "available" && settings.updates.autoDownload) await updater.download(result);
  }

  async function install() {
    const current = updater.status;
    const currentInfo = "info" in current ? current.info : null;
    await mutation.mutate(async () => {
      const checkpoint = await window.hcodeDesktop?.createUpgradeCheckpoint?.({
        currentVersion: currentInfo?.currentVersion,
        targetVersion: currentInfo?.latestVersion,
        channel: settings.updates.channel,
      });
      if (!checkpoint?.path) throw new Error("无法创建升级检查点");
      if (!(await updater.install())) throw new Error("更新安装程序启动失败");
      return checkpoint;
    }, {
      success: (checkpoint) => advancedMode ? `升级检查点已创建：${checkpoint.path}` : "升级检查点已创建，安装程序已启动",
      reload: false,
    });
  }

  return <div className="settings-form-surface settings-update-workbench" data-setting-id="updates.channel" tabIndex={-1}>
    <section className="settings-update-overview">
      <div><span className="settings-update-overview-icon"><Rocket size={22} /></span><div><h2>桌面更新</h2><p>安全检查新版本，下载后验证文件大小与 SHA-512，安装前自动创建升级检查点。</p></div></div>
      <div><span className={status.kind === "error" ? "is-error" : status.kind === "upToDate" || status.kind === "downloaded" || status.kind === "done" ? "is-ready" : ""}>{statusText}</span><button type="button" disabled={active} onClick={() => void check()}><RefreshCw size={14} />检查更新</button></div>
    </section>

    <section className="settings-update-pipeline">
      {stages.map((stage, index) => <article key={stage.id} className={`is-${stage.state}`}><span>{stage.state === "complete" ? <CheckCircle2 size={16} /> : stage.state === "error" ? <AlertTriangle size={16} /> : stage.state === "active" ? <RefreshCw size={16} /> : index + 1}</span><strong>{stage.label}</strong>{index < stages.length - 1 ? <i /> : null}</article>)}
    </section>

    {progress !== null ? <section className="settings-update-progress"><div><span>下载进度</span><strong>{progress}%</strong></div><progress max={100} value={progress} /><p>{status.kind === "downloading" ? `${formatArtifactSize(status.received)} / ${formatArtifactSize(status.total)}` : ""}</p></section> : null}
    {mutation.error ? <p className="settings-update-feedback is-error"><AlertTriangle size={15} />{mutation.error}</p> : null}
    {mutation.success ? <p className="settings-update-feedback"><CheckCircle2 size={15} />{mutation.success}</p> : null}
    {status.kind === "error" ? <p className="settings-update-feedback is-error"><AlertTriangle size={15} />{status.message}</p> : null}

    <section className="settings-update-policy">
      <header><div><h2>发布通道与策略</h2><p>Stable 用于正式版本，Beta 用于提前体验，Canary 用于高频开发构建。高级模式可自定义发布清单。</p></div><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void save()}><Save size={14} />保存策略</button></header>
      <div className={`settings-update-policy-grid${advancedMode ? "" : " is-basic"}`}>
        <div className="settings-update-channel"><span>更新通道</span><SegmentedControl value={settings.updates.channel} onChange={(channel) => setSettings((current) => ({ ...current, updates: { ...current.updates, channel } }))} options={[{ value: "stable", label: "Stable", description: "稳定版本" }, { value: "beta", label: "Beta", description: "提前体验" }, { value: "canary", label: "Canary", description: "每日构建" }]} /></div>
        {advancedMode ? <label className="settings-update-manifest"><span>更新清单 HTTPS URL</span><input value={settings.updates.manifestUrl} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, manifestUrl: event.target.value } }))} placeholder="https://updates.example.com/stable/latest.yml" /><small>{settings.updates.manifestUrl && !validUpdateManifestUrl(settings.updates.manifestUrl) ? "仅允许 HTTPS" : "留空时更新功能保持未配置状态"}</small></label> : null}
      </div>
      <div className="settings-update-toggles"><label><input type="checkbox" checked={settings.updates.autoCheck} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, autoCheck: event.target.checked } }))} /><span><strong>启动后自动检查</strong><small>读取发布信息，但不会自动安装。</small></span></label><label><input type="checkbox" checked={settings.updates.autoDownload} onChange={(event) => setSettings((current) => ({ ...current, updates: { ...current.updates, autoDownload: event.target.checked } }))} /><span><strong>发现更新后自动下载</strong><small>下载完成后仍需手动确认安装。</small></span></label></div>
    </section>

    <section className="settings-update-current">
      <header><div><h2>当前版本与检查结果</h2><p>版本信息来自桌面壳和发布服务，不由前端比较或猜测。</p></div><Clock3 size={18} /></header>
      <div className="settings-update-version-grid"><div><span>当前客户端</span><strong>{info?.currentVersion ?? runtime.connection.desktopRuntime?.appVersion ?? "未返回"}</strong></div><div><span>最新版本</span><strong>{info?.latestVersion ?? "--"}</strong></div><div><span>通道</span><strong>{info?.channel ?? settings.updates.channel}</strong></div><div><span>发布日期</span><strong>{info?.releaseDate ? new Date(info.releaseDate).toLocaleString("zh-CN") : "--"}</strong></div></div>
      {info?.artifact ? <dl><div><dt>更新文件</dt><dd>{info.artifact.name}</dd></div><div><dt>文件大小</dt><dd>{formatArtifactSize(info.artifact.size)}</dd></div><div><dt>SHA-512</dt><dd><code>{info.artifact.sha512}</code></dd></div>{advancedMode ? <div><dt>清单</dt><dd><code>{info.manifestUrl ?? "未返回"}</code></dd></div> : null}</dl> : <div className="settings-update-empty"><PackageCheck size={28} /><strong>尚无可下载更新</strong><p>检查更新后，这里会显示真实构件信息。</p></div>}
    </section>

    {info ? <section className="settings-update-release">
      <header><div><h2>发布说明与安装</h2><p>安装前会创建升级检查点；只有已下载并校验的文件才能启动安装程序。</p></div><ShieldCheck size={18} /></header>
      {info.releaseNotes ? <pre>{info.releaseNotes}</pre> : <p className="settings-update-no-notes">发布服务未提供说明。</p>}
      <div><button type="button" disabled={!info.artifact || active} onClick={() => void updater.download(info)}><FileDown size={14} />下载并校验</button><button type="button" disabled={status.kind !== "downloaded" || mutation.busy} onClick={() => void install()}><Rocket size={14} />创建检查点并安装</button>{downloadedPath ? <button type="button" className="settings-secondary-action" onClick={() => void window.hcodeDesktop?.showItemInFolder?.(downloadedPath)}><FolderOpen size={14} />在文件夹中显示</button> : null}</div>
    </section> : null}

    <section className="settings-update-runtime">
      <header><div><h2>运行时状态</h2><p>桌面壳与 app-server 版本不同步时，应先完成完整性检查再安装新版本。</p></div></header>
      <dl><div><dt>Desktop</dt><dd>{runtime.connection.desktopRuntime?.appVersion ?? "未返回"}</dd></div><div><dt>App-server</dt><dd>{runtime.connection.userAgent ?? "未连接"}</dd></div><div><dt>Runtime 文件</dt><dd>{runtime.connection.desktopRuntime ? (runtime.connection.desktopRuntime.runtimeExists ? "已就绪" : "缺失") : "未检测到"}</dd></div><div><dt>连接状态</dt><dd>{runtime.connection.status}</dd></div></dl>
    </section>
  </div>;
}
