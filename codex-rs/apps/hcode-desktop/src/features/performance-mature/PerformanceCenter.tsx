import { useMemo, useState } from 'react';
import { BottleneckPanel } from './BottleneckPanel';
import { MetricOverview } from './MetricOverview';
import { CloseIcon, ExportIcon, PlayIcon, RefreshIcon, StopIcon } from './PerformanceIcons';
import { PerformanceTimeline } from './PerformanceTimeline';
import { SessionSidebar } from './SessionSidebar';
import type { PerformanceCategory, PerformanceCenterProps, PerformanceExportFormat, StartSamplingRequest } from './types';
import { usePerformanceCenter } from './usePerformanceCenter';
import './performance-mature.css';

const ALL_CATEGORIES: PerformanceCategory[] = ['webview', 'video', 'startup', 'memory', 'frame', 'network'];
const CAPABILITY_LABELS: Record<string, string> = { devices: '设备枚举', sampling: '性能采样', sessionDetails: '会话详情', liveStream: '实时指标流', export: '导出', sourceNavigation: '源码跳转' };

export function PerformanceCenter({ controller, workspaceRoot, initialSessionId, className = '', onClose }: PerformanceCenterProps) {
  const runtime = usePerformanceCenter(controller, initialSessionId);
  const { snapshot, detail, loading, detailLoading, busy, error } = runtime;
  const [category, setCategory] = useState<PerformanceCategory | 'all'>('all');
  const [showSampler, setShowSampler] = useState(false);
  const [sampleCategories, setSampleCategories] = useState<PerformanceCategory[]>(ALL_CATEGORIES);
  const [applicationId, setApplicationId] = useState('');
  const [sessionName, setSessionName] = useState('');
  const [exportResult, setExportResult] = useState<string | null>(null);
  const active = useMemo(() => snapshot?.sessions.find((session) => session.id === snapshot.activeSessionId), [snapshot]);
  const selectedDevice = snapshot?.devices.find((device) => device.id === snapshot.selectedDeviceId);

  if (loading || !snapshot) return <div className={`perf-loading ${className}`}><span /><strong>{error ? '性能中心无法连接 Runtime' : '正在读取性能采样状态'}</strong><p>{error || '检查设备、采样会话与分析能力…'}</p><button type="button" onClick={() => void runtime.load()}><RefreshIcon />重试</button></div>;

  const capabilities = snapshot.capabilities;
  const unavailableCapabilities = Object.entries(capabilities).filter(([, capability]) => !capability.available && capability.reason);
  const start = async () => {
    if (!controller.startSampling || !snapshot.selectedDeviceId) { runtime.setError(capabilities.sampling.reason || 'Runtime 不支持性能采样。'); return; }
    const request: StartSamplingRequest = { deviceId: snapshot.selectedDeviceId, categories: sampleCategories, applicationId: applicationId.trim() || undefined, sessionName: sessionName.trim() || undefined };
    const next = await runtime.mutate('start', () => controller.startSampling!(request), runtime.setSnapshot);
    if (next) { runtime.setSelectedSessionId(next.activeSessionId); setShowSampler(false); }
  };
  const stop = async () => {
    if (!controller.stopSampling || !active) { runtime.setError(capabilities.sampling.reason || 'Runtime 不支持停止采样。'); return; }
    await runtime.mutate('stop', () => controller.stopSampling!(active.id), runtime.setSnapshot);
  };
  const exportSession = async (format: PerformanceExportFormat) => {
    if (!controller.exportSession || !runtime.selectedSessionId) { runtime.setError(capabilities.export.reason || 'Runtime 不支持导出。'); return; }
    const result = await runtime.mutate('export', () => controller.exportSession!(runtime.selectedSessionId!, format));
    if (result) setExportResult(result.path);
  };

  return <div className={`perf-center ${className}`}>
    <SessionSidebar devices={snapshot.devices} selectedDeviceId={snapshot.selectedDeviceId} sessions={snapshot.sessions} selectedSessionId={runtime.selectedSessionId} deviceUnavailable={!capabilities.devices.available ? capabilities.devices.reason || '当前 Runtime 不支持设备枚举。' : undefined} onDeviceChange={(deviceId) => { if (!controller.selectDevice) { runtime.setError(capabilities.devices.reason || 'Runtime 不支持设备选择。'); return; } void runtime.mutate('device', () => controller.selectDevice!(deviceId), runtime.setSnapshot); }} onSessionSelect={runtime.setSelectedSessionId} />
    <main className="perf-main">
      <header className="perf-topbar"><div><small>HARMONYOS / PERFORMANCE CENTER</small><h2>{detail?.name || '性能分析'}</h2><p>{workspaceRoot || detail?.bundleName || '未绑定工作目录'}</p></div><div className="perf-topbar__actions">
        <button type="button" className="perf-icon-button" title="刷新 Runtime 状态" disabled={Boolean(busy)} onClick={() => void runtime.load()}><RefreshIcon /></button>
        <div className="perf-export"><button type="button" disabled={!runtime.selectedSessionId || !capabilities.export.available || Boolean(busy)} title={!capabilities.export.available ? capabilities.export.reason : undefined}><ExportIcon />导出</button><div>{(['json','csv','trace'] as PerformanceExportFormat[]).map((format) => <button type="button" key={format} disabled={!capabilities.export.available || !controller.exportSession} title={!capabilities.export.available ? capabilities.export.reason : undefined} onClick={() => void exportSession(format)}>{format.toUpperCase()}</button>)}</div></div>
        {active ? <button type="button" className="perf-action is-stop" disabled={Boolean(busy)} onClick={() => void stop()}><StopIcon />停止采样</button> : <button type="button" className="perf-action" disabled={!capabilities.sampling.available || selectedDevice?.connectionStatus !== 'online' || Boolean(busy)} title={!capabilities.sampling.available ? capabilities.sampling.reason : undefined} onClick={() => setShowSampler(true)}><PlayIcon />新建采样</button>}
        {onClose && <button type="button" className="perf-icon-button" aria-label="关闭性能中心" onClick={onClose}><CloseIcon /></button>}
      </div></header>
      {error && <div className="perf-error"><strong>Runtime 操作失败</strong><span>{error}</span><button onClick={() => runtime.setError(null)}>关闭</button></div>}
      {exportResult && <div className="perf-export-result"><ExportIcon /><span>导出完成：{exportResult}</span><button onClick={() => setExportResult(null)}>×</button></div>}
      <div className="perf-scroll">
        {unavailableCapabilities.length > 0 && <details className="perf-runtime-boundary"><summary>Runtime 能力限制 <span>{unavailableCapabilities.length}</span></summary><div>{unavailableCapabilities.map(([id, capability]) => <p key={id}><strong>{capabilityName(id)}</strong><span>{capability.reason}</span></p>)}</div></details>}
        {!capabilities.sessionDetails.available ? <Unavailable reason={capabilities.sessionDetails.reason} /> : detailLoading ? <div className="perf-detail-loading"><span />正在读取采样详情…</div> : detail ? <>
          <div className="perf-session-meta"><span className={`perf-live is-${detail.status}`}>{detail.status === 'running' ? 'LIVE' : detail.status.toUpperCase()}</span><span>{selectedDevice?.name || detail.deviceId}</span><span>{detail.sampleCount !== undefined ? `${detail.sampleCount} samples` : '采样点由 Runtime 管理'}</span><span>{formatRange(detail.startedAt, detail.endedAt)}</span></div>
          {detail.status === 'running' && !capabilities.liveStream.available && <div className="perf-capability-note"><strong>实时指标流不可用</strong><span>{capabilities.liveStream.reason || '当前 Runtime 只能在采样结束后返回完整结果。'}</span></div>}
          <MetricOverview metrics={detail.metrics} category={category} onCategoryChange={setCategory} />
          <PerformanceTimeline metrics={detail.metrics} points={detail.timeline} events={detail.events} category={category} />
          <BottleneckPanel bottlenecks={detail.bottlenecks.filter((item) => category === 'all' || item.category === category)} recommendations={detail.recommendations.filter((item) => category === 'all' || item.category === category)} canNavigate={capabilities.sourceNavigation.available && Boolean(controller.openLocation)} unavailableReason={capabilities.sourceNavigation.reason} onOpenLocation={(location) => { if (controller.openLocation) void runtime.mutate('location', () => controller.openLocation!(location)); }} />
        </> : <div className="perf-empty perf-empty--page">选择一个真实采样会话查看指标、时间线和瓶颈。</div>}
      </div>
    </main>
    {showSampler && <div className="perf-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowSampler(false)}><section className="perf-sampler" role="dialog" aria-modal="true" aria-labelledby="perf-sampler-title"><header><div><small>NEW CAPTURE</small><h3 id="perf-sampler-title">配置采样会话</h3></div><button onClick={() => setShowSampler(false)}><CloseIcon /></button></header><div className="perf-sampler__device"><span>{selectedDevice?.name}</span><small>{selectedDevice?.model} · {selectedDevice?.osVersion}</small></div><label>应用 Bundle Name <input value={applicationId} onChange={(event) => setApplicationId(event.target.value)} placeholder="由 Runtime 使用当前前台应用，或输入 bundleName" /></label><label>会话名称 <input value={sessionName} onChange={(event) => setSessionName(event.target.value)} placeholder="可选，由 Runtime 生成默认名称" /></label><fieldset><legend>采样维度</legend><div>{ALL_CATEGORIES.map((item) => { const supported = selectedDevice?.supportedCategories.includes(item); return <label key={item} className={!supported ? 'is-disabled' : ''}><input type="checkbox" checked={sampleCategories.includes(item) && supported} disabled={!supported} onChange={() => setSampleCategories((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} /><span>{categoryName(item)}</span></label>; })}</div></fieldset><footer><button onClick={() => setShowSampler(false)}>取消</button><button className="is-primary" disabled={!sampleCategories.length || Boolean(busy)} onClick={() => void start()}><PlayIcon />开始真实采样</button></footer></section></div>}
  </div>;
}

function Unavailable({ reason }: { reason?: string }) { return <div className="perf-unavailable"><strong>当前 Runtime 不支持性能会话详情</strong><p>{reason || '升级 Runtime 或连接支持 SmartPerf / DevEco Profiler 数据的设备后重试。'}</p></div>; }
function categoryName(value: PerformanceCategory) { return { webview: 'WebView', video: '短视频', startup: '启动', memory: '内存', frame: '帧率', network: '网络' }[value]; }
function capabilityName(value: string) { return CAPABILITY_LABELS[value] || value; }
function formatRange(start: number, end?: number) { const startDate = new Date(start < 1e12 ? start * 1000 : start); if (!end) return startDate.toLocaleTimeString('zh-CN'); const duration = (end < 1e12 ? end * 1000 : end) - startDate.getTime(); return duration >= 60000 ? `${(duration / 60000).toFixed(1)} min` : `${(duration / 1000).toFixed(1)} sec`; }
