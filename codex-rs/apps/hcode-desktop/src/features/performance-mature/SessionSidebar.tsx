import { DeviceIcon, GaugeIcon } from './PerformanceIcons';
import type { PerformanceDevice, SamplingSessionSummary } from './types';

export function SessionSidebar({ devices, selectedDeviceId, sessions, selectedSessionId, deviceUnavailable, onDeviceChange, onSessionSelect }: { devices: PerformanceDevice[]; selectedDeviceId?: string; sessions: SamplingSessionSummary[]; selectedSessionId?: string; deviceUnavailable?: string; onDeviceChange: (id: string) => void; onSessionSelect: (id: string) => void }) {
  return <aside className="perf-sidebar">
    <div className="perf-brand"><span><GaugeIcon /></span><div><strong>Performance</strong><small>HarmonyOS Inspector</small></div></div>
    <section className="perf-device"><label><DeviceIcon />目标设备</label>{deviceUnavailable ? <p className="perf-unavailable-mini">{deviceUnavailable}</p> : devices.length ? <select aria-label="目标设备" value={selectedDeviceId || ''} onChange={(event) => onDeviceChange(event.target.value)}>{devices.map((device) => <option key={device.id} value={device.id} disabled={device.connectionStatus !== 'online'}>{device.name} · {device.connectionStatus}</option>)}</select> : <p className="perf-unavailable-mini">Runtime 未返回设备</p>}</section>
    <div className="perf-sidebar__heading"><span>采样会话</span><em>{sessions.length}</em></div>
    <nav className="perf-sessions" aria-label="采样会话">
      {sessions.length === 0 && <div className="perf-sessions__empty">连接设备并开始真实采样后，会话将显示在这里。</div>}
      {sessions.map((session) => <button type="button" key={session.id} className={session.id === selectedSessionId ? 'is-active' : ''} onClick={() => onSessionSelect(session.id)}>
        <span className={`perf-session-dot is-${session.status}`} /><span><strong>{session.name}</strong><small>{formatTime(session.startedAt)} · {session.categories.length} 类指标</small></span>{session.status === 'running' && <em>LIVE</em>}
      </button>)}
    </nav>
  </aside>;
}

function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(timestamp < 1e12 ? timestamp * 1000 : timestamp);
}

