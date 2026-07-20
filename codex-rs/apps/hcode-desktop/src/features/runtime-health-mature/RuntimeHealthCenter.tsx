import { useCallback, useEffect, useMemo, useState } from 'react';
import { ComponentHealthGrid } from './ComponentHealthGrid';
import { DiagnosticBundlePanel } from './DiagnosticBundlePanel';
import { EnvironmentMatrix } from './EnvironmentMatrix';
import { formatTimestamp } from './formatters';
import { RuntimeLogViewer } from './RuntimeLogViewer';
import type {
  RuntimeCapabilityAvailability,
  RuntimeHealthCapabilityName,
  RuntimeHealthCenterProps,
  RuntimeHealthSnapshot,
} from './types';
import './runtime-health.css';

type RuntimeHealthTab = 'overview' | 'logs' | 'environment' | 'diagnostics';

const healthText: Record<RuntimeHealthSnapshot['overallHealth'], string> = {
  healthy: '运行正常', degraded: '部分能力受限', unhealthy: 'Runtime 异常', unknown: '状态未知', unavailable: '服务不可用',
};
const connectionText: Record<RuntimeHealthSnapshot['connection'], string> = {
  connected: '已连接', connecting: '正在连接', reconnecting: '正在重连', disconnected: '连接已断开', error: '连接失败', unavailable: '连接能力不可用',
};

function HealthIcon({ name }: { name: 'refresh' | 'close' | 'link' | 'warning' }) {
  const paths = {
    refresh: <><path d="M20 6v5h-5" /><path d="M18.5 9a7 7 0 1 0 1 6" /></>,
    close: <><path d="m7 7 10 10" /><path d="M17 7 7 17" /></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" /><path d="M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1" /></>,
    warning: <><path d="M12 3 2.8 20h18.4L12 3Z" /><path d="M12 9v5" /><path d="M12 17h.01" /></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

export default function RuntimeHealthCenter({ controller, onClose }: RuntimeHealthCenterProps) {
  const [snapshot, setSnapshot] = useState<RuntimeHealthSnapshot>();
  const [tab, setTab] = useState<RuntimeHealthTab>('overview');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>();
  const [actionError, setActionError] = useState<string>();
  const [busyAction, setBusyAction] = useState<string>();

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
    action: () => Promise<RuntimeHealthSnapshot | void>,
  ) => {
    setBusyAction(actionName);
    setActionError(undefined);
    try {
      const next = await action();
      if (next) setSnapshot(next); else await refresh(false);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyAction(undefined);
    }
  }, [refresh]);

  const capability = useCallback((name: RuntimeHealthCapabilityName) => snapshot?.capabilities[name] ?? {
    available: false,
    reason: 'Runtime 健康服务尚未加载',
  }, [snapshot]);
  const boundCapability = useCallback((
    name: RuntimeHealthCapabilityName,
    handlerAvailable: boolean,
  ): RuntimeCapabilityAvailability => {
    const declared = capability(name);
    if (!handlerAvailable) return { available: false, reason: declared.reason ?? '当前 Controller 未实现此能力' };
    return declared;
  }, [capability]);

  const observedAt = formatTimestamp(snapshot?.observedAt);
  const summary = useMemo(() => {
    const components = snapshot?.components ?? [];
    return {
      healthy: components.filter((component) => component.health === 'healthy').length,
      unhealthy: components.filter((component) => component.health === 'unhealthy' || component.health === 'unavailable').length,
      environmentAvailable: (snapshot?.environment ?? []).filter((item) => item.status === 'available').length,
      environmentTotal: snapshot?.environment.length ?? 0,
    };
  }, [snapshot]);

  if (loading && !snapshot) {
    return <section className="runtime-health-center"><div className="runtime-health-loading"><i /><strong>正在读取 Runtime 健康状态</strong><span>等待客户端、app-server 与 Core 返回诊断数据…</span></div></section>;
  }
  if (!snapshot) {
    return <section className="runtime-health-center"><div className="runtime-health-fatal"><HealthIcon name="warning" /><strong>无法连接 Runtime 健康服务</strong><p>{loadError ?? 'Controller 未返回健康快照。'}</p><button className="runtime-health-button primary" onClick={() => void refresh()}>重新连接</button></div></section>;
  }

  const reconnectCapability = boundCapability('reconnect', Boolean(controller.reconnect));
  const loadLogsCapability = boundCapability('loadLogs', Boolean(controller.loadLogs));
  const generateDiagnosticsCapability = boundCapability('generateDiagnosticBundle', Boolean(controller.generateDiagnosticBundle));

  return (
    <section className="runtime-health-center">
      <header className="runtime-health-header">
        <div>
          <span className="runtime-health-kicker">SYSTEM OBSERVABILITY</span>
          <h1>Runtime 健康与诊断</h1>
          <p>查看 HCode Desktop、app-server 与 Core 的真实运行状态。</p>
        </div>
        <div className="runtime-health-header-actions">
          <button className="runtime-health-icon-button" disabled={loading} title="刷新健康状态" onClick={() => void refresh()}><HealthIcon name="refresh" /></button>
          {onClose && <button className="runtime-health-icon-button" title="关闭" onClick={onClose}><HealthIcon name="close" /></button>}
        </div>
      </header>

      {(loadError || actionError) && <div className="runtime-health-action-error" role="alert"><HealthIcon name="warning" /><div><strong>Runtime 操作失败</strong><span>{actionError ?? loadError}</span></div><button onClick={() => { setLoadError(undefined); setActionError(undefined); }}>关闭</button></div>}

      <section className={`runtime-health-hero health-${snapshot.overallHealth}`}>
        <div className="runtime-health-signal"><span><i /><i /><i /></span><div><small>OVERALL HEALTH</small><strong>{healthText[snapshot.overallHealth]}</strong><p>{snapshot.connectionMessage ?? connectionText[snapshot.connection]}</p></div></div>
        <div className="runtime-health-summary">
          <div><small>组件</small><strong>{summary.healthy}<em> / {snapshot.components.length}</em></strong><span>正常运行</span></div>
          <div><small>问题</small><strong>{snapshot.issues.length}</strong><span>{summary.unhealthy ? `${summary.unhealthy} 个异常组件` : 'Runtime 报告项'}</span></div>
          <div><small>环境</small><strong>{summary.environmentAvailable}<em> / {summary.environmentTotal}</em></strong><span>能力可用</span></div>
          <div><small>观测时间</small><strong className="time">{observedAt ?? '未报告'}</strong><span>来自 Controller</span></div>
        </div>
        <div className="runtime-connection-action">
          <span className={`connection-${snapshot.connection}`}><i />{connectionText[snapshot.connection]}</span>
          <button className="runtime-health-button primary" disabled={!reconnectCapability.available || busyAction === 'reconnect' || snapshot.connection === 'connecting' || snapshot.connection === 'reconnecting'} title={reconnectCapability.reason} onClick={() => controller.reconnect && void invoke('reconnect', () => controller.reconnect!())}><HealthIcon name="link" />{busyAction === 'reconnect' || snapshot.connection === 'reconnecting' ? '重连中…' : '重新连接'}</button>
        </div>
      </section>

      <nav className="runtime-health-tabs" aria-label="Runtime 诊断页面">
        <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}><span>健康总览</span><em>{snapshot.components.length}</em></button>
        <button className={tab === 'logs' ? 'active' : ''} onClick={() => setTab('logs')}><span>运行日志</span>{!loadLogsCapability.available && <em className="unavailable">不可用</em>}</button>
        <button className={tab === 'environment' ? 'active' : ''} onClick={() => setTab('environment')}><span>环境能力</span><em>{snapshot.environment.length}</em></button>
        <button className={tab === 'diagnostics' ? 'active' : ''} onClick={() => setTab('diagnostics')}><span>诊断包</span>{!generateDiagnosticsCapability.available && <em className="unavailable">不可用</em>}</button>
      </nav>

      <main className="runtime-health-content">
        {tab === 'overview' && (
          snapshot.components.length ? <ComponentHealthGrid
            components={snapshot.components}
            issues={snapshot.issues}
            restartCapability={boundCapability('restartComponent', Boolean(controller.restartComponent))}
            recoveryCapability={boundCapability('runRecoveryAction', Boolean(controller.runRecoveryAction))}
            busyAction={busyAction}
            onRestart={(componentId) => controller.restartComponent && void invoke(`restart:${componentId}`, () => controller.restartComponent!(componentId))}
            onRecover={(issueId, actionId) => controller.runRecoveryAction && void invoke(`recovery:${issueId}:${actionId}`, () => controller.runRecoveryAction!(issueId, actionId))}
          /> : <div className="runtime-health-empty"><strong>没有组件健康数据</strong><span>Controller 尚未报告客户端、app-server 或 Core 状态。</span></div>
        )}
        {tab === 'logs' && <RuntimeLogViewer
          controller={controller}
          sources={snapshot.logSources}
          loadCapability={loadLogsCapability}
          copyCapability={boundCapability('copyLogs', Boolean(controller.copyLogs))}
          exportCapability={boundCapability('exportLogs', Boolean(controller.exportLogs))}
          dataDirectoryCapability={boundCapability('openDataDirectory', Boolean(controller.openDataDirectory))}
          logFileCapability={boundCapability('revealLogFile', Boolean(controller.revealLogFile))}
          dataDirectoryLabel={snapshot.dataDirectoryLabel}
          logFileLabel={snapshot.logFileLabel}
        />}
        {tab === 'environment' && <EnvironmentMatrix capabilities={snapshot.environment} />}
        {tab === 'diagnostics' && <DiagnosticBundlePanel
          diagnostics={snapshot.diagnostics}
          generateCapability={generateDiagnosticsCapability}
          cancelCapability={boundCapability('cancelDiagnosticBundle', Boolean(controller.cancelDiagnosticBundle))}
          revealCapability={boundCapability('revealDiagnosticBundle', Boolean(controller.revealDiagnosticBundle))}
          busyAction={busyAction}
          onGenerate={(sectionIds) => controller.generateDiagnosticBundle && void invoke('generateDiagnostics', () => controller.generateDiagnosticBundle!(sectionIds))}
          onCancel={(operationId) => controller.cancelDiagnosticBundle && void invoke('cancelDiagnostics', () => controller.cancelDiagnosticBundle!(operationId))}
          onReveal={(artifactId) => controller.revealDiagnosticBundle && void invoke('revealDiagnostics', async () => { await controller.revealDiagnosticBundle!(artifactId); })}
        />}
      </main>
    </section>
  );
}

