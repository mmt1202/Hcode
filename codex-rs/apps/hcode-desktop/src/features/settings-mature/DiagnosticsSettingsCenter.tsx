import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  DiagnosticsRuntimePanel,
  createElectronDiagnosticsBridge,
  unavailableDiagnosticsSnapshot,
  type DiagnosticsRuntimeSnapshot,
} from '../diagnostics-runtime-mature';
import { TelemetryPage } from './AdvancedSettingsPages';
import type { SettingsMatureController, TelemetrySettings, UnavailableCapability } from './types';

type DiagnosticsSettingsPage = 'privacy' | 'diagnostics' | 'logs' | 'updates' | 'export';

const PAGES: Array<{ id: DiagnosticsSettingsPage; label: string }> = [
  { id: 'privacy', label: '隐私' },
  { id: 'diagnostics', label: '诊断' },
  { id: 'logs', label: '日志' },
  { id: 'updates', label: '更新' },
  { id: 'export', label: '导出' },
];

interface DiagnosticsSettingsCenterProps {
  telemetry?: TelemetrySettings;
  telemetryCapability: UnavailableCapability;
  controller: SettingsMatureController;
  onTelemetrySaved(): void;
}

interface LogLocationState {
  availability: 'available' | 'unavailable' | 'error';
  fileName?: string;
  reason?: string;
}

function safeFileName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const fileName = value.split(/[\\/]/).pop();
  return fileName && !/(?:secret|token|credential|password|prompt)/i.test(fileName) ? fileName.slice(0, 120) : undefined;
}

function desktopLogBridge(): { getLogPath?: () => Promise<unknown> } | undefined {
  return (window as Window & { hcode?: { getLogPath?: () => Promise<unknown> } }).hcode;
}

function StateRow({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="sm-diagnostics-state-row"><div><strong>{label}</strong><small>{detail}</small></div><span>{value}</span></div>;
}

function UnavailableState({ reason }: { reason: string }) {
  return <div className="sm-diagnostics-unavailable" role="status"><strong>unavailable</strong><span>{reason}</span></div>;
}

export function DiagnosticsSettingsCenter({ telemetry, telemetryCapability, controller, onTelemetrySaved }: DiagnosticsSettingsCenterProps) {
  const bridge = useMemo(() => createElectronDiagnosticsBridge(), []);
  const [page, setPage] = useState<DiagnosticsSettingsPage>('privacy');
  const [snapshot, setSnapshot] = useState<DiagnosticsRuntimeSnapshot>(() => unavailableDiagnosticsSnapshot());
  const [loading, setLoading] = useState(true);
  const [logLocation, setLogLocation] = useState<LogLocationState>({ availability: 'unavailable', reason: '日志位置桥尚未读取' });
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<string>();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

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

  useEffect(() => {
    if (page !== 'logs') return;
    const api = desktopLogBridge();
    if (!api?.getLogPath) {
      setLogLocation({ availability: 'unavailable', reason: 'unavailable: Electron 未提供本地日志位置桥' });
      return;
    }
    let active = true;
    void api.getLogPath().then((path) => {
      if (!active) return;
      const fileName = safeFileName(path);
      setLogLocation(fileName
        ? { availability: 'available', fileName }
        : { availability: 'unavailable', reason: 'unavailable: 日志桥没有返回安全文件名' });
    }).catch(() => {
      if (active) setLogLocation({ availability: 'error', reason: 'unavailable: 无法读取本地日志位置' });
    });
    return () => { active = false; };
  }, [page]);

  const moveTabFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? PAGES.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + PAGES.length) % PAGES.length;
    setPage(PAGES[next].id);
    tabRefs.current[next]?.focus();
  };

  const exportOnce = async () => {
    setExporting(true);
    setExportResult(undefined);
    const result = await bridge.exportOnce();
    setExportResult(result.exported
      ? `本地诊断元数据已导出${result.fileName ? `：${result.fileName}` : ''}。未由设置中心上传。`
      : result.reason ?? '导出未完成。');
    setExporting(false);
  };

  return <div className="sm-diagnostics-center">
    <div className="sm-diagnostics-toolbar">
      <div role="tablist" aria-label="隐私与诊断设置页面" className="sm-diagnostics-tabs">
        {PAGES.map((item, index) => <button
          key={item.id}
          ref={(element) => { tabRefs.current[index] = element; }}
          id={`sm-diagnostics-tab-${item.id}`}
          type="button"
          role="tab"
          aria-selected={page === item.id}
          aria-controls={`sm-diagnostics-page-${item.id}`}
          tabIndex={page === item.id ? 0 : -1}
          className={page === item.id ? 'is-active' : ''}
          onKeyDown={(event) => moveTabFocus(event, index)}
          onClick={() => setPage(item.id)}
        >{item.label}</button>)}
      </div>
      <button type="button" className="btn btn-ghost btn-sm" disabled={loading} onClick={() => void refresh()}>{loading ? '读取中…' : '刷新状态'}</button>
    </div>

    <div id={`sm-diagnostics-page-${page}`} role="tabpanel" aria-labelledby={`sm-diagnostics-tab-${page}`} tabIndex={0}>
      {page === 'privacy' && <PrivacySettingsPage snapshot={snapshot} telemetry={telemetry} telemetryCapability={telemetryCapability} controller={controller} onSaved={onTelemetrySaved} />}
      {page === 'diagnostics' && <DiagnosticsRuntimePanel bridge={bridge} className="sm-diagnostics-runtime-panel" />}
      {page === 'logs' && <LogsSettingsPage snapshot={snapshot} location={logLocation} />}
      {page === 'updates' && <UpdatesSettingsPage snapshot={snapshot} />}
      {page === 'export' && <ExportSettingsPage snapshot={snapshot} exporting={exporting} result={exportResult} onExport={() => void exportOnce()} />}
    </div>
  </div>;
}

function PrivacySettingsPage({ snapshot, telemetry, telemetryCapability, controller, onSaved }: { snapshot: DiagnosticsRuntimeSnapshot; telemetry?: TelemetrySettings; telemetryCapability: UnavailableCapability; controller: SettingsMatureController; onSaved(): void }) {
  const telemetryMismatch = telemetry?.enabled === true && snapshot.privacy.telemetryUpload === 'disabled';
  return <div className="sm-diagnostics-page-grid">
    <section className="sm-card"><header><div><h3>本地隐私边界</h3><p>以下状态来自 Electron 诊断快照；没有桥接的值保持 unknown。</p></div></header><div className="sm-card__body">
      <StateRow label="遥测上传策略" value={snapshot.privacy.telemetryUpload} detail="设置中心不会自行启用或上传遥测。" />
      <StateRow label="诊断导出内容" value={snapshot.privacy.exportedContent} detail="仅允许脱敏元数据；不展示 prompt、文件内容或完整用户路径。" />
      <StateRow label="导出授权保留" value={snapshot.privacy.authorizationPersistence} detail="每次导出单独授权，不持久化授权对象。" />
    </div></section>
    {telemetryMismatch && <div className="sm-warning" role="alert">设置来源与 Electron 本地上传策略不一致；此页面不会把任一状态解释为已上传。</div>}
    {telemetry && telemetryCapability.available && controller.saveTelemetry
      ? <TelemetryPage value={telemetry} save={controller.saveTelemetry} controller={controller} onSaved={onSaved} />
      : <UnavailableState reason={telemetryCapability.reason ?? 'unavailable: Runtime 未提供可编辑遥测设置'} />}
  </div>;
}

function LogsSettingsPage({ snapshot, location }: { snapshot: DiagnosticsRuntimeSnapshot; location: LogLocationState }) {
  return <div className="sm-diagnostics-page-grid"><section className="sm-card"><header><div><h3>本地日志</h3><p>日志内容不加载到设置中心，仅显示经过截断的文件名与诊断事件计数。</p></div></header><div className="sm-card__body">
    <StateRow label="日志位置" value={location.fileName ?? location.availability} detail="完整用户路径不会进入 UI 状态。" />
    <StateRow label="近期诊断事件" value={String(snapshot.events.length)} detail="最多展示诊断桥返回的 50 条元数据事件。" />
    <StateRow label="日志内容查看" value="unavailable" detail="当前桥未提供经过脱敏的日志读取 API。" />
  </div></section>{location.reason && <UnavailableState reason={location.reason} />}</div>;
}

function UpdatesSettingsPage({ snapshot }: { snapshot: DiagnosticsRuntimeSnapshot }) {
  return <div className="sm-diagnostics-page-grid"><section className="sm-card"><header><div><h3>更新观测状态</h3><p>只显示本地桥报告的状态，不推断签名、发布或安装成功。</p></div></header><div className="sm-card__body">
    <StateRow label="更新状态" value={snapshot.update.state} detail={snapshot.update.checkedAt ? `观测于 ${new Date(snapshot.update.checkedAt).toLocaleString()}` : '检查时间未报告。'} />
    <StateRow label="更新来源" value={snapshot.update.source} detail="unknown 与 not-configured 均不会被解释为可更新。" />
    <StateRow label="制品签名" value={snapshot.update.signature} detail="诊断桥没有提供签名验证证据。" />
    <StateRow label="远端上传" value={snapshot.update.upload} detail="设置中心不执行上传，也不推断其他进程是否上传。" />
  </div></section></div>;
}

function ExportSettingsPage({ snapshot, exporting, result, onExport }: { snapshot: DiagnosticsRuntimeSnapshot; exporting: boolean; result?: string; onExport(): void }) {
  const available = snapshot.availability === 'available' && snapshot.privacy.consentRequiredForExport && snapshot.privacy.authorizationPersistence === 'none';
  return <div className="sm-diagnostics-page-grid"><section className="sm-card"><header><div><h3>一次性授权导出</h3><p>Electron 会在每次导出时请求确认并选择保存位置；授权不会由设置中心保存。</p></div></header><div className="sm-card__body sm-diagnostics-export">
    <ul><li>仅导出本地元数据</li><li>排除 secret、prompt、附件、文件内容和完整用户路径</li><li>不会默认上传遥测或诊断文件</li></ul>
    <button type="button" className="btn btn-primary" disabled={!available || exporting} title={available ? '打开 Electron 一次性授权流程' : 'unavailable: 诊断桥未声明一次性授权边界'} onClick={onExport}>{exporting ? '等待 Electron 授权…' : '选择位置并导出'}</button>
    {!available && <UnavailableState reason="unavailable: 一次性授权导出桥或隐私声明不完整" />}
    {result && <p className="sm-transfer-result" role="status">{result}</p>}
  </div></section></div>;
}
