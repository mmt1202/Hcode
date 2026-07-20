import { useCallback, useEffect, useMemo, useState } from 'react';
import { createElectronDiagnosticsBridge, unavailableDiagnosticsSnapshot } from './bridge';
import type { DiagnosticsRuntimePanelProps, DiagnosticsRuntimeSnapshot } from './types';
import './diagnostics-runtime-mature.css';

const runtimeLabels: Record<DiagnosticsRuntimeSnapshot['runtime']['state'], string> = {
  stopped: '已停止', starting: '启动中', running: '进程已启动', restarting: '重启中', failed: '启动失败', unknown: '未知',
};
const updateLabels: Record<DiagnosticsRuntimeSnapshot['update']['state'], string> = {
  unavailable: '不可用', checking: '检查中', available: '发现更新', downloaded: '已下载', failed: '检查失败', unknown: '未知',
};
const eventLabels = {
  'main-process': '主进程', renderer: '渲染进程', runtime: 'Runtime',
  recovered: '已恢复', 'restart-scheduled': '已安排重启', failed: '失败',
} as const;

function formatTime(value: string | null): string {
  if (!value) return '未报告';
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(value));
}

function Signal({ state }: { state: 'neutral' | 'warning' | 'danger' }) {
  return <span className={`diagnostics-runtime__signal diagnostics-runtime__signal--${state}`} aria-hidden="true"><i /><i /><i /></span>;
}

export function DiagnosticsRuntimePanel({ bridge: injectedBridge, className = '' }: DiagnosticsRuntimePanelProps) {
  const bridge = useMemo(() => injectedBridge ?? createElectronDiagnosticsBridge(), [injectedBridge]);
  const [snapshot, setSnapshot] = useState(() => unavailableDiagnosticsSnapshot('正在读取本地诊断状态'));
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string>();

  const refresh = useCallback(async () => {
    setLoading(true);
    setSnapshot(await bridge.load());
    setLoading(false);
  }, [bridge]);

  useEffect(() => {
    let active = true;
    void bridge.load().then((value) => { if (active) { setSnapshot(value); setLoading(false); } });
    const unsubscribe = bridge.subscribe((value) => { if (active) setSnapshot(value); });
    return () => { active = false; unsubscribe(); };
  }, [bridge]);

  const exportOnce = useCallback(async () => {
    setExporting(true);
    setNotice(undefined);
    const result = await bridge.exportOnce();
    setNotice(result.exported
      ? `本地元数据已导出${result.fileName ? `：${result.fileName}` : ''}。未执行上传。`
      : result.reason ?? '导出未完成。');
    setExporting(false);
  }, [bridge]);

  const runtimeTone = snapshot.runtime.state === 'failed' ? 'danger' : snapshot.runtime.state === 'restarting' ? 'warning' : 'neutral';
  const recentFailures = snapshot.events.filter((event) => event.outcome === 'failed').length;

  return <section className={`diagnostics-runtime ${className}`.trim()} aria-labelledby="diagnostics-runtime-title">
    <header className="diagnostics-runtime__header">
      <div>
        <p className="diagnostics-runtime__eyebrow">LOCAL EVIDENCE / NFR-011—020</p>
        <h2 id="diagnostics-runtime-title">桌面诊断与隐私</h2>
        <p>只呈现 Electron 本地桥实际报告的元数据。进程已启动不代表服务健康。</p>
      </div>
      <div className="diagnostics-runtime__actions">
        <button type="button" className="diagnostics-runtime__button diagnostics-runtime__button--quiet" disabled={loading} onClick={() => void refresh()}>{loading ? '读取中…' : '刷新'}</button>
        <button type="button" className="diagnostics-runtime__button" disabled={exporting || !snapshot.privacy.consentRequiredForExport} title={!snapshot.privacy.consentRequiredForExport ? 'unavailable: 一次性授权导出未由桥声明' : '每次导出都会在 Electron 中单独请求授权'} onClick={() => void exportOnce()}>{exporting ? '等待授权…' : '一次性授权导出'}</button>
      </div>
    </header>

    {snapshot.availability !== 'available' && <div className="diagnostics-runtime__unavailable" role="status"><strong>{snapshot.availability}</strong><span>{snapshot.message ?? 'unavailable'}</span></div>}
    {notice && <div className="diagnostics-runtime__notice" role="status"><span>{notice}</span><button type="button" aria-label="关闭导出结果" onClick={() => setNotice(undefined)}>×</button></div>}

    <div className="diagnostics-runtime__ledger">
      <article>
        <div className="diagnostics-runtime__card-label"><Signal state={runtimeTone} />Runtime</div>
        <strong>{runtimeLabels[snapshot.runtime.state]}</strong>
        <p>{snapshot.runtime.state === 'running' ? '仅确认子进程已启动；readiness 未观测。' : snapshot.runtime.errorPresent ? '本地状态报告存在错误；错误正文不在面板展示。' : '没有额外健康证据。'}</p>
        <dl><div><dt>重启计数</dt><dd>{snapshot.runtime.restartCount ?? '—'}</dd></div><div><dt>退出码</dt><dd>{snapshot.runtime.lastExitCode ?? '—'}</dd></div></dl>
      </article>
      <article>
        <div className="diagnostics-runtime__card-label"><Signal state={snapshot.update.state === 'failed' ? 'danger' : 'neutral'} />更新来源</div>
        <strong>{updateLabels[snapshot.update.state]}</strong>
        <p>{snapshot.update.source === 'local-updater' ? '状态来自本地 updater。' : snapshot.update.source === 'not-configured' ? '当前未配置更新来源。' : '更新来源未报告。'}</p>
        <dl><div><dt>签名</dt><dd>未报告</dd></div><div><dt>上传</dt><dd>未报告</dd></div></dl>
      </article>
      <article>
        <div className="diagnostics-runtime__card-label"><Signal state={snapshot.health === 'degraded' ? 'warning' : 'neutral'} />诊断判定</div>
        <strong>{snapshot.health === 'degraded' ? '降级' : snapshot.health === 'unavailable' ? '不可用' : '未知'}</strong>
        <p>不从进程状态推断 healthy；性能、无障碍与兼容性没有测量就保持未评估。</p>
        <dl><div><dt>观测时间</dt><dd>{formatTime(snapshot.observedAt)}</dd></div><div><dt>失败事件</dt><dd>{recentFailures}</dd></div></dl>
      </article>
    </div>

    <div className="diagnostics-runtime__grid">
      <section className="diagnostics-runtime__section">
        <div className="diagnostics-runtime__section-heading"><div><span>RETENTION LEDGER</span><h3>崩溃与恢复事件</h3></div><em>{snapshot.events.length} / 50</em></div>
        {snapshot.events.length ? <ol className="diagnostics-runtime__events">{[...snapshot.events].reverse().map((event) => <li key={`${event.occurredAt}:${event.kind}:${event.outcome}`}><time dateTime={event.occurredAt}>{formatTime(event.occurredAt)}</time><strong>{eventLabels[event.kind]}</strong><span className={`is-${event.outcome}`}>{eventLabels[event.outcome]}</span></li>)}</ol> : <p className="diagnostics-runtime__empty">没有桥接的近期事件。此处不会生成占位崩溃记录。</p>}
      </section>
      <section className="diagnostics-runtime__section">
        <div className="diagnostics-runtime__section-heading"><div><span>PRIVACY BOUNDARY</span><h3>本地数据边界</h3></div><em>{snapshot.privacy.telemetryUpload}</em></div>
        <ul className="diagnostics-runtime__privacy">
          <li><strong>遥测上传</strong><span>{snapshot.privacy.telemetryUpload === 'disabled' ? '默认禁用' : '状态未知'}</span></li>
          <li><strong>导出内容</strong><span>{snapshot.privacy.exportedContent === 'metadata-only' ? '仅元数据' : '状态未知'}</span></li>
          <li><strong>授权保留</strong><span>{snapshot.privacy.authorizationPersistence === 'none' ? '不持久化' : '状态未知'}</span></li>
          <li><strong>排除内容</strong><span>secret、完整用户路径、prompt、附件与文件内容</span></li>
        </ul>
      </section>
    </div>

    <footer className="diagnostics-runtime__footer">
      <span>Performance: {snapshot.assessments.performance}</span><span>Accessibility: {snapshot.assessments.accessibility}</span><span>Compatibility: {snapshot.assessments.compatibility}</span>
      <small>更新签名、发布状态和远端上传均不由此面板推断。</small>
    </footer>
  </section>;
}

export default DiagnosticsRuntimePanel;
