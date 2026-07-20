import { useCallback, useEffect, useMemo, useState } from 'react';
import { nextRunFor } from './configCodec';
import type { AutomationBotController } from './controller';
import type { AutomationMetadata, AutomationSchedule, BotPlatform, ChannelDraft, ScheduleFrequency } from './types';
import './automation-bot.css';

const CHANNELS: Array<{ platform: BotPlatform; name: string; hint: string }> = [
  { platform: 'qq', name: 'QQ', hint: '机器人 UIN / OneBot 网关' },
  { platform: 'weChat', name: '微信', hint: '微信 Bot 账号 / 控制服务' },
  { platform: 'feishu', name: '飞书', hint: 'App ID / 事件网关' },
];
const FREQUENCIES: Array<{ value: ScheduleFrequency; label: string }> = [
  { value: 'once', label: '一次' }, { value: 'hourly', label: '每小时' },
  { value: 'daily', label: '每天' }, { value: 'weekly', label: '每周' },
];
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

interface AutomationBotPageProps { controller: AutomationBotController }

function formatTime(value: string | null): string {
  return value ? new Date(value).toLocaleString() : '—';
}

function scheduleDescription(schedule: AutomationSchedule): string {
  if (schedule.frequency === 'once') return `一次 · ${formatTime(schedule.runAt)}`;
  if (schedule.frequency === 'hourly') return `每小时 · ${schedule.runAt.split(':')[1] ?? '00'} 分`;
  if (schedule.frequency === 'weekly') return `每周 · ${WEEKDAYS[schedule.weekday]} ${schedule.runAt}`;
  return `每天 · ${schedule.runAt}`;
}

function newSchedule(): AutomationSchedule {
  const now = new Date(Date.now() + 3_600_000);
  return {
    id: crypto.randomUUID(), name: '', prompt: '', frequency: 'daily',
    runAt: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    weekday: now.getDay(), enabled: true, workspace: '', threadId: null,
    lastRunAt: null, nextRunAt: null, lastStatus: 'idle', lastError: null,
    notificationEnabled: true, notificationStatus: 'disabled',
  };
}

export default function AutomationBotPage({ controller }: AutomationBotPageProps) {
  const [tab, setTab] = useState<'channels' | 'schedules' | 'sessions'>('channels');
  const [channels, setChannels] = useState<ChannelDraft[]>([]);
  const [metadata, setMetadata] = useState<AutomationMetadata>({ schedules: [], sessions: [] });
  const [masterEnabled, setMasterEnabled] = useState(false);
  const [workspace, setWorkspace] = useState('');
  const [serviceUrl, setServiceUrl] = useState('');
  const [secretEnvVars, setSecretEnvVars] = useState<Record<BotPlatform, string>>({ qq: '', weChat: '', feishu: '' });
  const [secretConfigured, setSecretConfigured] = useState<Record<BotPlatform, boolean>>({ qq: false, weChat: false, feishu: false });
  const [statusLabels, setStatusLabels] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<AutomationSchedule | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      const snapshot = await controller.load();
      setChannels(snapshot.channels); setMetadata(snapshot.metadata);
      setMasterEnabled(snapshot.status.enabled);
      setWorkspace(snapshot.status.defaultWorkspace ?? '');
      setServiceUrl(snapshot.status.controlServiceUrl ?? '');
      setStatusLabels(Object.fromEntries(snapshot.status.connections.map((item) => [item.platform, item.readiness])));
      setSecretConfigured(await controller.secretStatus(snapshot.channels));
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }, [controller]);

  useEffect(() => { void load(); }, [load]);

  const updateChannel = (platform: BotPlatform, patch: Partial<ChannelDraft>) => {
    setChannels((current) => current.map((channel) => channel.platform === platform ? { ...channel, ...patch } : channel));
  };

  const saveChannels = async () => {
    setBusy(true); setError(null); setNotice(null);
    try {
      const withSecrets = await Promise.all(channels.map(async (channel) => {
        const envVar = secretEnvVars[channel.platform].trim();
        return envVar ? { ...channel, secretRef: await controller.setSecretEnvVar(channel.platform, envVar) } : channel;
      }));
      await controller.saveChannels({ enabled: masterEnabled, workspace, controlServiceUrl: serviceUrl, channels: withSecrets });
      setSecretEnvVars({ qq: '', weChat: '', feishu: '' }); setNotice('Bot 配置和 Secret 环境变量引用已保存');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };

  const persistSchedules = async (schedules: AutomationSchedule[]) => {
    const next = { ...metadata, schedules };
    setMetadata(next); await controller.saveMetadata(next);
  };

  const saveSchedule = async () => {
    if (!editing || !editing.name.trim() || !editing.prompt.trim()) return;
    setBusy(true); setError(null);
    try {
      const normalized = { ...editing, nextRunAt: nextRunFor(editing) };
      const exists = metadata.schedules.some((item) => item.id === normalized.id);
      await persistSchedules(exists
        ? metadata.schedules.map((item) => item.id === normalized.id ? normalized : item)
        : [...metadata.schedules, normalized]);
      setEditing(null); setNotice(exists ? '计划已更新' : '计划已创建');
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };

  const runNow = async (schedule: AutomationSchedule) => {
    setBusy(true); setError(null);
    try { setMetadata(await controller.run(schedule, metadata)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };

  const failures = useMemo(() => metadata.schedules.filter((item) => item.lastStatus === 'failed'), [metadata.schedules]);

  return (
    <section className="automation-page">
      <header className="automation-hero">
        <div><span className="automation-kicker">BACKGROUND AUTOMATION</span><h1>Bot 与定时任务</h1><p>管理消息入口、后台计划、会话映射与通知交付状态。</p></div>
        <button className="btn btn-ghost" disabled={busy} onClick={() => void load()}>{busy ? '同步中…' : '刷新状态'}</button>
      </header>
      <nav className="automation-tabs">
        <button className={tab === 'channels' ? 'active' : ''} onClick={() => setTab('channels')}>渠道</button>
        <button className={tab === 'schedules' ? 'active' : ''} onClick={() => setTab('schedules')}>计划 <span>{metadata.schedules.length}</span></button>
        <button className={tab === 'sessions' ? 'active' : ''} onClick={() => setTab('sessions')}>会话映射 <span>{metadata.sessions.length}</span></button>
      </nav>
      {error && <div className="automation-alert error">{error}</div>}
      {notice && <div className="automation-alert success">{notice}</div>}

      {tab === 'channels' && <div className="automation-stack">
        <div className="automation-toolbar card">
          <label className="switch-label"><input type="checkbox" checked={masterEnabled} onChange={(event) => setMasterEnabled(event.target.checked)} /><span />Bot 总开关</label>
          <label>默认工作区<input className="input" value={workspace} onChange={(event) => setWorkspace(event.target.value)} placeholder="D:\\workspace" /></label>
          <label>控制服务地址<input className="input" value={serviceUrl} onChange={(event) => setServiceUrl(event.target.value)} placeholder="ws://127.0.0.1:..." /></label>
        </div>
        <div className="channel-grid">{CHANNELS.map((definition) => {
          const channel = channels.find((item) => item.platform === definition.platform);
          if (!channel) return null;
          const state = statusLabels[channel.platform] ?? 'missingConfig';
          return <article className="channel-card card" key={channel.platform}>
            <div className="channel-heading"><div className={`channel-mark ${channel.platform}`}>{definition.name.slice(0, 1)}</div><div><h2>{definition.name}</h2><p>{definition.hint}</p></div><span className={`badge ${state === 'ready' ? 'badge-success' : state === 'disabled' ? '' : 'badge-warning'}`}>{state}</span></div>
            <label className="switch-label"><input type="checkbox" checked={channel.enabled} onChange={(event) => updateChannel(channel.platform, { enabled: event.target.checked })} /><span />启用渠道</label>
            <label>账号标识<input className="input" value={channel.accountId} onChange={(event) => updateChannel(channel.platform, { accountId: event.target.value })} /></label>
            <label>独立端点（可选）<input className="input" value={channel.endpoint} onChange={(event) => updateChannel(channel.platform, { endpoint: event.target.value })} /></label>
            <label>Secret 环境变量 <small>{secretConfigured[channel.platform] ? '已配置安全引用；留空保持不变' : '尚未配置'}</small><input className="input" value={secretEnvVars[channel.platform]} onChange={(event) => setSecretEnvVars((current) => ({ ...current, [channel.platform]: event.target.value }))} placeholder="例如 HCODE_FEISHU_BOT_SECRET" /></label>
            <code>{channel.secretRef || `secret::bot::${channel.platform}`}</code>
          </article>;
        })}</div>
        <div className="automation-actions"><button className="btn btn-primary" disabled={busy} onClick={() => void saveChannels()}>保存并校验</button></div>
      </div>}

      {tab === 'schedules' && <div className="automation-stack">
        <div className="schedule-summary"><div><strong>{metadata.schedules.filter((item) => item.enabled).length}</strong><span>运行中</span></div><div><strong>{failures.length}</strong><span>失败记录</span></div><div><strong>{metadata.schedules.filter((item) => item.notificationStatus === 'pending').length}</strong><span>待通知</span></div><button className="btn btn-primary" onClick={() => setEditing(newSchedule())}>＋ 新建计划</button></div>
        {metadata.schedules.length === 0 ? <div className="automation-empty card"><strong>还没有后台计划</strong><p>创建一次、每小时、每天或每周执行的 Agent 任务。</p></div> :
          <div className="schedule-list">{metadata.schedules.map((schedule) => <article className="schedule-card card" key={schedule.id}>
            <div className="schedule-main"><div className="schedule-title"><span className={`run-dot ${schedule.lastStatus}`} /><h3>{schedule.name}</h3><span className="badge">{scheduleDescription(schedule)}</span></div><p>{schedule.prompt}</p><div className="schedule-times"><span>上次 {formatTime(schedule.lastRunAt)}</span><span>下次 {formatTime(schedule.nextRunAt)}</span><span>通知 {schedule.notificationStatus}</span></div>{schedule.lastError && <div className="failure-record">{schedule.lastError}</div>}</div>
            <div className="schedule-actions"><label className="switch-label compact"><input type="checkbox" checked={schedule.enabled} onChange={(event) => void persistSchedules(metadata.schedules.map((item) => item.id === schedule.id ? { ...item, enabled: event.target.checked, nextRunAt: nextRunFor({ ...item, enabled: event.target.checked }) } : item))} /><span /></label><button className="btn btn-ghost btn-sm" onClick={() => void runNow(schedule)}>立即运行</button><button className="btn btn-ghost btn-sm" onClick={() => setEditing({ ...schedule })}>编辑</button><button className="btn btn-danger btn-sm" onClick={() => void persistSchedules(metadata.schedules.filter((item) => item.id !== schedule.id))}>删除</button></div>
          </article>)}</div>}
      </div>}

      {tab === 'sessions' && <div className="session-table card"><div className="session-row head"><span>渠道</span><span>外部会话</span><span>HCode Thread</span><span>更新时间</span></div>{metadata.sessions.length === 0 ? <div className="automation-empty"><strong>暂无会话映射</strong><p>Bot 收到外部消息并绑定 HCode Thread 后会显示在这里。</p></div> : metadata.sessions.map((mapping) => <div className="session-row" key={`${mapping.platform}-${mapping.conversationId}`}><span className="badge">{mapping.platform}</span><code>{mapping.conversationId}</code><code>{mapping.threadId}</code><span>{formatTime(mapping.updatedAt)}</span></div>)}</div>}

      {editing && <div className="automation-modal-backdrop" onMouseDown={() => setEditing(null)}><div className="automation-modal" onMouseDown={(event) => event.stopPropagation()}><header><div><span className="automation-kicker">SCHEDULE</span><h2>{metadata.schedules.some((item) => item.id === editing.id) ? '编辑计划' : '新建计划'}</h2></div><button className="btn btn-ghost" onClick={() => setEditing(null)}>×</button></header><div className="automation-form">
        <label>名称<input className="input" value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
        <label>任务指令<textarea className="textarea" rows={5} value={editing.prompt} onChange={(event) => setEditing({ ...editing, prompt: event.target.value })} /></label>
        <div className="frequency-picker">{FREQUENCIES.map((item) => <button className={editing.frequency === item.value ? 'active' : ''} key={item.value} onClick={() => setEditing({ ...editing, frequency: item.value })}>{item.label}</button>)}</div>
        <div className="automation-form-row">{editing.frequency === 'once' ? <label>执行时间<input className="input" type="datetime-local" value={editing.runAt} onChange={(event) => setEditing({ ...editing, runAt: event.target.value })} /></label> : <label>时间<input className="input" type="time" value={editing.runAt} onChange={(event) => setEditing({ ...editing, runAt: event.target.value })} /></label>}{editing.frequency === 'weekly' && <label>星期<select className="input" value={editing.weekday} onChange={(event) => setEditing({ ...editing, weekday: Number(event.target.value) })}>{WEEKDAYS.map((day, index) => <option value={index} key={day}>{day}</option>)}</select></label>}</div>
        <label>工作区<input className="input" value={editing.workspace} onChange={(event) => setEditing({ ...editing, workspace: event.target.value })} placeholder={workspace || '继承 Bot 默认工作区'} /></label>
        <label className="switch-label"><input type="checkbox" checked={editing.notificationEnabled} onChange={(event) => setEditing({ ...editing, notificationEnabled: event.target.checked })} /><span />完成后发送通知</label>
      </div><footer><button className="btn btn-ghost" onClick={() => setEditing(null)}>取消</button><button className="btn btn-primary" disabled={busy || !editing.name.trim() || !editing.prompt.trim()} onClick={() => void saveSchedule()}>保存计划</button></footer></div></div>}
    </section>
  );
}
