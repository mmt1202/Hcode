import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatBytes, formatTimestamp } from './formatters';
import { OfflinePackagePanel } from './OfflinePackagePanel';
import { ReleaseNotes } from './ReleaseNotes';
import type {
  AutomaticUpdateSettings,
  UpdateCapabilityAvailability,
  UpdateCapabilityName,
  UpdateCenterProps,
  UpdateCenterSnapshot,
  UpdatePackage,
  VersionMatchStatus,
} from './types';
import { UpdateProgress } from './UpdateProgress';
import { UpdateSettingsPanel } from './UpdateSettingsPanel';
import './update-center.css';

const phaseLabels: Record<UpdateCenterSnapshot['phase'], string> = {
  idle: '等待检查',
  checking: '正在检查',
  upToDate: '已是最新版本',
  available: '发现可用更新',
  downloading: '正在下载',
  paused: '下载已暂停',
  downloaded: '可以安装',
  installing: '正在安装',
  restarting: '正在重新启动',
  error: '更新遇到问题',
};

const matchLabels: Record<VersionMatchStatus, string> = {
  matched: '版本匹配',
  clientAhead: '客户端版本较新',
  runtimeAhead: 'Runtime 版本较新',
  runtimeMissing: 'Runtime 未连接',
  incompatible: '版本不兼容',
  unknown: '兼容性未知',
};

function MiniIcon({ name }: { name: 'refresh' | 'close' | 'arrow' | 'box' | 'warning' }) {
  const paths = {
    refresh: <><path d="M20 6v5h-5" /><path d="M18.5 9a7 7 0 1 0 1 6" /></>,
    close: <><path d="m7 7 10 10" /><path d="M17 7 7 17" /></>,
    arrow: <><path d="M5 12h14" /><path d="m14 7 5 5-5 5" /></>,
    box: <><path d="m4 7 8-4 8 4-8 4-8-4Z" /><path d="M4 7v10l8 4 8-4V7" /><path d="M12 11v10" /></>,
    warning: <><path d="M12 3 2.8 20h18.4L12 3Z" /><path d="M12 9v5" /><path d="M12 17h.01" /></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

export default function UpdateCenter({ controller, onClose }: UpdateCenterProps) {
  const [snapshot, setSnapshot] = useState<UpdateCenterSnapshot>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>();
  const [activeAction, setActiveAction] = useState<string>();
  const [actionError, setActionError] = useState<string>();

  const refresh = useCallback(async (showLoading = true, signal?: AbortSignal) => {
    if (showLoading) setLoading(true);
    setLoadError(undefined);
    try {
      const next = await controller.load(signal);
      if (!signal?.aborted) setSnapshot(next);
    } catch (reason) {
      if (!signal?.aborted) setLoadError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (!signal?.aborted && showLoading) setLoading(false);
    }
  }, [controller]);

  useEffect(() => {
    const abort = new AbortController();
    void refresh(true, abort.signal);
    const unsubscribe = controller.subscribe?.((next) => setSnapshot(next));
    return () => {
      abort.abort();
      unsubscribe?.();
    };
  }, [controller, refresh]);

  const invoke = useCallback(async (
    actionName: string,
    action: () => Promise<UpdateCenterSnapshot | void>,
  ) => {
    setActiveAction(actionName);
    setActionError(undefined);
    try {
      const next = await action();
      if (next) setSnapshot(next);
      else await refresh(false);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setActiveAction(undefined);
    }
  }, [refresh]);

  const release = snapshot?.availableRelease;
  const updatePackage = snapshot?.readyPackage;
  const compatibility = snapshot?.runtimeMatch ?? {
    status: 'unknown' as const,
    message: 'Runtime 未提供兼容性状态',
    expectedRuntimeVersion: undefined,
  };
  const selectedChannel = snapshot?.channels.find((channel) => channel.id === snapshot.selectedChannelId);
  const lastChecked = formatTimestamp(snapshot?.lastCheckedAt);
  const runtimeError = snapshot?.error;
  const capability = useCallback((name: UpdateCapabilityName) => snapshot?.capabilities[name] ?? {
    available: false,
    reason: '更新 Runtime 尚未加载',
  }, [snapshot]);
  const boundCapability = useCallback((
    name: UpdateCapabilityName,
    handlerAvailable: boolean,
  ): UpdateCapabilityAvailability => {
    const declared = capability(name);
    if (!handlerAvailable) {
      return {
        available: false,
        reason: declared.reason ?? '当前 Controller 未实现此桌面能力',
      };
    }
    return declared;
  }, [capability]);

  const canInstallReadyPackage = useMemo(() => Boolean(
    updatePackage?.installable && capability('install').available,
  ), [capability, updatePackage]);

  const check = () => {
    if (!snapshot || !controller.checkForUpdates) return;
    void invoke('check', () => controller.checkForUpdates!(snapshot.selectedChannelId));
  };

  const setChannel = (channelId: string) => {
    if (!controller.changeChannel) return;
    void invoke('channel', () => controller.changeChannel!(channelId));
  };

  const download = () => {
    if (!release || !controller.download) return;
    void invoke('download', () => controller.download!(release.id));
  };

  const install = (targetPackage: UpdatePackage) => {
    if (!controller.install) return;
    void invoke('install', () => controller.install!(targetPackage.id));
  };

  const restartToInstall = (targetPackage: UpdatePackage) => {
    if (!controller.restartToInstall) return;
    void invoke('restart', () => controller.restartToInstall!(targetPackage.id));
  };

  if (loading && !snapshot) {
    return <section className="hcode-update-center"><div className="hcode-update-loading"><i /><strong>正在连接桌面更新服务</strong><span>读取客户端、Runtime 和安装状态…</span></div></section>;
  }

  if (!snapshot) {
    return <section className="hcode-update-center"><div className="hcode-update-fatal"><MiniIcon name="warning" /><strong>无法读取更新状态</strong><p>{loadError ?? '当前桌面 Runtime 未返回更新信息。'}</p><button className="hcode-update-button primary" onClick={() => void refresh()}>重新连接</button></div></section>;
  }

  return (
    <section className="hcode-update-center">
      <header className="hcode-update-header">
        <div>
          <span className="hcode-update-kicker">DESKTOP LIFECYCLE</span>
          <h1>更新与安装</h1>
          <p>保持 HCode 客户端与内置 Coding Runtime 版本一致。</p>
        </div>
        <div className="hcode-update-header-actions">
          <button className="hcode-update-icon-button" disabled={loading} title="刷新状态" onClick={() => void refresh()}><MiniIcon name="refresh" /></button>
          {onClose && <button className="hcode-update-icon-button" title="关闭" onClick={onClose}><MiniIcon name="close" /></button>}
        </div>
      </header>

      {(actionError || loadError) && (
        <div className="hcode-update-action-error" role="alert">
          <MiniIcon name="warning" />
          <div><strong>桌面 Runtime 操作失败</strong><span>{actionError ?? loadError}</span></div>
          <button onClick={() => { setActionError(undefined); setLoadError(undefined); }}>关闭</button>
        </div>
      )}

      <div className="hcode-update-scroll">
        <section className={`hcode-update-hero phase-${snapshot.phase}`}>
          <div className="hcode-update-hero-topline">
            <span className="hcode-update-state"><i />{phaseLabels[snapshot.phase]}</span>
            <span>{lastChecked ? `上次检查 ${lastChecked}` : '尚未完成更新检查'}</span>
          </div>
          <div className="hcode-update-version-stage">
            <div className="hcode-update-version current"><small>当前客户端</small><strong>v{snapshot.client.version}</strong>{snapshot.client.build && <span>Build {snapshot.client.build}</span>}</div>
            <div className={`hcode-update-version-arrow ${release ? 'active' : ''}`}><MiniIcon name="arrow" /></div>
            <div className={`hcode-update-version target ${release ? 'available' : ''}`}><small>{release ? '可用版本' : '更新通道'}</small><strong>{release ? `v${release.version}` : selectedChannel?.name ?? snapshot.selectedChannelId}</strong>{release?.sizeBytes !== undefined && <span>{formatBytes(release.sizeBytes)}</span>}</div>
          </div>

          <div className="hcode-update-hero-actions">
            <label className="hcode-update-channel">
              <span>通道</span>
              <select
                value={snapshot.selectedChannelId}
                disabled={!boundCapability('changeChannel', Boolean(controller.changeChannel)).available || activeAction === 'channel'}
                title={boundCapability('changeChannel', Boolean(controller.changeChannel)).reason}
                onChange={(event) => setChannel(event.target.value)}
              >
                {snapshot.channels.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}{channel.managed ? '（托管）' : ''}</option>)}
              </select>
            </label>
            <button
              className="hcode-update-button quiet"
              disabled={!boundCapability('check', Boolean(controller.checkForUpdates)).available || activeAction === 'check' || snapshot.phase === 'checking'}
              title={boundCapability('check', Boolean(controller.checkForUpdates)).reason}
              onClick={check}
            >
              <MiniIcon name="refresh" />
              {snapshot.phase === 'checking' || activeAction === 'check' ? '检查中…' : '检查更新'}
            </button>
            {snapshot.phase === 'available' && release && (
              <button className="hcode-update-button primary" disabled={!boundCapability('download', Boolean(controller.download)).available || activeAction === 'download'} title={boundCapability('download', Boolean(controller.download)).reason} onClick={download}>{activeAction === 'download' ? '准备下载…' : '下载更新'}</button>
            )}
          </div>
        </section>

        <section className="hcode-update-compatibility" aria-label="客户端与 Runtime 版本兼容性">
          <div className="hcode-update-component">
            <span className="hcode-update-component-glyph">UI</span>
            <div><small>HCode Desktop</small><strong>{snapshot.client.version}</strong><em>{snapshot.client.protocolVersion ? `Protocol ${snapshot.client.protocolVersion}` : '协议版本未报告'}</em></div>
          </div>
          <div className={`hcode-update-match match-${compatibility.status}`}><span /><strong>{matchLabels[compatibility.status]}</strong><small>{compatibility.message ?? 'Runtime 未提供额外兼容性说明'}</small></div>
          <div className="hcode-update-component runtime">
            <span className="hcode-update-component-glyph"><MiniIcon name="box" /></span>
            <div><small>HCode Coding Runtime</small><strong>{snapshot.runtime?.version ?? '未连接'}</strong><em>{snapshot.runtime?.protocolVersion ? `Protocol ${snapshot.runtime.protocolVersion}` : compatibility.expectedRuntimeVersion ? `期望 ${compatibility.expectedRuntimeVersion}` : '协议版本未报告'}</em></div>
          </div>
        </section>

        {(snapshot.phase === 'downloading' || snapshot.phase === 'paused') && (
          <UpdateProgress
            progress={snapshot.progress}
            paused={snapshot.phase === 'paused'}
            canPause={boundCapability('pauseDownload', Boolean(controller.pauseDownload)).available && Boolean(snapshot.progress)}
            canResume={boundCapability('resumeDownload', Boolean(controller.resumeDownload)).available && Boolean(snapshot.progress)}
            pauseReason={boundCapability('pauseDownload', Boolean(controller.pauseDownload)).reason}
            resumeReason={boundCapability('resumeDownload', Boolean(controller.resumeDownload)).reason}
            busy={activeAction === 'pause' || activeAction === 'resume'}
            onPause={() => snapshot.progress && controller.pauseDownload && void invoke('pause', () => controller.pauseDownload!(snapshot.progress!.downloadId))}
            onResume={() => snapshot.progress && controller.resumeDownload && void invoke('resume', () => controller.resumeDownload!(snapshot.progress!.downloadId))}
          />
        )}

        {snapshot.phase === 'downloaded' && updatePackage && (
          <section className="hcode-update-ready" aria-live="polite">
            <div className="hcode-update-ready-mark">READY</div>
            <div><span className="hcode-update-kicker">INSTALL PACKAGE VERIFIED</span><h2>更新已准备就绪</h2><p>{updatePackage.name}{updatePackage.runtimeVersion ? ` · 包含 Runtime ${updatePackage.runtimeVersion}` : ''}</p></div>
            <div className="hcode-update-ready-actions">
              <button className="hcode-update-button quiet" disabled={!boundCapability('revealPackage', Boolean(controller.revealPackage)).available} title={boundCapability('revealPackage', Boolean(controller.revealPackage)).reason} onClick={() => controller.revealPackage && void controller.revealPackage(updatePackage.id)}>显示安装包</button>
              {boundCapability('restartToInstall', Boolean(controller.restartToInstall)).available ? <button className="hcode-update-button primary" disabled={!updatePackage.installable || activeAction === 'restart'} title={updatePackage.installBlockedReason ?? boundCapability('restartToInstall', Boolean(controller.restartToInstall)).reason} onClick={() => restartToInstall(updatePackage)}>{activeAction === 'restart' ? '正在重启…' : '安装并重启'}</button> : <button className="hcode-update-button primary" disabled={!canInstallReadyPackage || !controller.install || activeAction === 'install'} title={updatePackage.installBlockedReason ?? boundCapability('install', Boolean(controller.install)).reason} onClick={() => install(updatePackage)}>{activeAction === 'install' ? '正在启动安装…' : '立即安装'}</button>}
            </div>
          </section>
        )}

        {(snapshot.phase === 'installing' || snapshot.phase === 'restarting') && (
          <section className="hcode-update-lifecycle" aria-live="assertive"><i /><div><strong>{snapshot.phase === 'restarting' ? '正在重新启动 HCode' : '正在移交安装程序'}</strong><span>请勿强制关闭应用。后续状态由桌面 Runtime 报告。</span></div></section>
        )}

        {(runtimeError || snapshot.phase === 'error') && (
          <section className="hcode-update-runtime-error" role="alert">
            <MiniIcon name="warning" />
            <div><span className="hcode-update-kicker">{runtimeError?.code ?? 'UPDATE ERROR'}</span><h2>{runtimeError?.message ?? '更新过程未能完成'}</h2>{runtimeError?.details && <p>{runtimeError.details}</p>}</div>
            <div>{runtimeError?.retryable && <button className="hcode-update-button quiet" disabled={!boundCapability('check', Boolean(controller.checkForUpdates)).available || activeAction === 'check'} onClick={check}>重新检查</button>}{release?.releasePageAvailable && <button className="hcode-update-button ghost" disabled={!boundCapability('openReleasePage', Boolean(controller.openReleasePage)).available} title={boundCapability('openReleasePage', Boolean(controller.openReleasePage)).reason} onClick={() => controller.openReleasePage && void controller.openReleasePage(release.id)}>打开发布页</button>}</div>
          </section>
        )}

        {release && (
          <section className="hcode-update-section hcode-update-release">
            <header><div><span className="hcode-update-kicker">RELEASE NOTES</span><h2>HCode {release.version}</h2><p>{release.publishedAt ? `发布于 ${formatTimestamp(release.publishedAt)}` : 'Runtime 未提供发布日期'}{release.mandatory ? ' · 必须更新' : ''}</p></div>{release.releasePageAvailable && <button className="hcode-update-button ghost" disabled={!boundCapability('openReleasePage', Boolean(controller.openReleasePage)).available} title={boundCapability('openReleasePage', Boolean(controller.openReleasePage)).reason} onClick={() => controller.openReleasePage && void controller.openReleasePage(release.id)}>完整发布说明 ↗</button>}</header>
            <ReleaseNotes summary={release.summary} notes={release.notes} />
          </section>
        )}

        <OfflinePackagePanel
          updatePackage={snapshot.offlinePackage}
          chooseCapability={boundCapability('chooseOfflinePackage', Boolean(controller.chooseOfflinePackage))}
          verifyCapability={boundCapability('verifyOfflinePackage', Boolean(controller.verifyOfflinePackage))}
          installCapability={boundCapability('installOfflinePackage', Boolean(controller.installOfflinePackage))}
          revealCapability={boundCapability('revealPackage', Boolean(controller.revealPackage))}
          busyAction={activeAction}
          onChoose={() => controller.chooseOfflinePackage && void invoke('chooseOffline', () => controller.chooseOfflinePackage!())}
          onVerify={(packageId) => controller.verifyOfflinePackage && void invoke('verifyOffline', () => controller.verifyOfflinePackage!(packageId))}
          onInstall={(packageId) => controller.installOfflinePackage && void invoke('installOffline', () => controller.installOfflinePackage!(packageId))}
          onReveal={(packageId) => controller.revealPackage && void invoke('revealOffline', async () => { await controller.revealPackage!(packageId); })}
        />

        <UpdateSettingsPanel settings={snapshot.settings} channels={snapshot.channels} capability={boundCapability('saveSettings', Boolean(controller.saveSettings))} busy={activeAction === 'settings'} onSave={(settings: AutomaticUpdateSettings) => controller.saveSettings && void invoke('settings', () => controller.saveSettings!(settings))} />
      </div>
    </section>
  );
}
