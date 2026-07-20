/**
 * Mature scheduled-task management surface for HCode Desktop.
 * Interaction structure informed by AionUi Scheduled Tasks (Apache-2.0).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { unavailableSchedulerCapabilities } from './controller';
import { DeleteScheduleDialog } from './DeleteScheduleDialog';
import { RunHistory } from './RunHistory';
import { ScheduleCalendar } from './ScheduleCalendar';
import { ScheduleEditor } from './ScheduleEditor';
import type {
  ScheduleDraft,
  ScheduleFrequency,
  ScheduleLastStatus,
  ScheduleRecord,
  SchedulerCenterProps,
  SchedulerSnapshot,
} from './types';
import './scheduler-mature.css';

type PrimaryTab = 'schedules' | 'history';
type ScheduleView = 'list' | 'calendar';
type ScheduleFilter = 'all' | 'active' | 'paused' | 'failed';

const EMPTY_SNAPSHOT: SchedulerSnapshot = {
  schedules: [],
  projects: [],
  models: [],
  capabilities: unavailableSchedulerCapabilities('正在等待 Runtime 返回能力信息'),
};

const STATUS_LABELS: Record<ScheduleLastStatus, string> = {
  never: '尚未运行',
  queued: '排队中',
  running: '执行中',
  succeeded: '上次成功',
  failed: '上次失败',
  missed: '已错过',
};

const FREQUENCY_LABELS: Record<ScheduleFrequency, string> = {
  manual: '手动触发',
  once: '单次执行',
  hourly: '每小时',
  daily: '每天',
  weekdays: '工作日',
  weekly: '每周',
  cron: 'Cron',
};

function formatTimestamp(value?: number): string {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—';
}

function formatSchedule(schedule: ScheduleRecord): string {
  const { timing } = schedule;
  if (timing.frequency === 'once') {
    return timing.runAt ? `单次 · ${new Date(timing.runAt).toLocaleString('zh-CN', { hour12: false })}` : '单次执行';
  }
  if (timing.frequency === 'daily') return `每天 ${timing.timeOfDay ?? ''}`.trim();
  if (timing.frequency === 'weekdays') return `工作日 ${timing.timeOfDay ?? ''}`.trim();
  if (timing.frequency === 'weekly') {
    const days = timing.weekdays?.join('、') ?? '—';
    return `每周 ${days} · ${timing.timeOfDay ?? '—'}`;
  }
  if (timing.frequency === 'cron') return timing.cronExpression ? `Cron · ${timing.cronExpression}` : 'Cron';
  return FREQUENCY_LABELS[timing.frequency];
}

function scheduleMatchesFilter(schedule: ScheduleRecord, filter: ScheduleFilter): boolean {
  if (filter === 'active') return schedule.enabled;
  if (filter === 'paused') return !schedule.enabled;
  if (filter === 'failed') return schedule.lastStatus === 'failed' || schedule.lastStatus === 'missed';
  return true;
}

export default function SchedulerCenter({
  controller,
  initialProjectId,
  onClose,
  onOpenTask,
}: SchedulerCenterProps) {
  const [snapshot, setSnapshot] = useState<SchedulerSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [tab, setTab] = useState<PrimaryTab>('schedules');
  const [view, setView] = useState<ScheduleView>('list');
  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState(initialProjectId ?? 'all');
  const [filter, setFilter] = useState<ScheduleFilter>('all');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [editing, setEditing] = useState<ScheduleRecord | 'new'>();
  const [deleting, setDeleting] = useState<ScheduleRecord>();
  const [busyId, setBusyId] = useState<string>();
  const [focusedScheduleId, setFocusedScheduleId] = useState<string>();

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(undefined);
    try {
      const next = await controller.load(signal);
      if (!signal?.aborted) setSnapshot(next);
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [controller]);

  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal);
    return () => abort.abort();
  }, [load]);

  const filteredSchedules = useMemo(() => {
    const query = search.trim().toLowerCase();
    return snapshot.schedules.filter((schedule) => {
      const matchesProject = projectId === 'all' || schedule.projectId === projectId;
      const matchesQuery = !query || `${schedule.name} ${schedule.description ?? ''} ${schedule.projectName ?? ''} ${schedule.prompt}`.toLowerCase().includes(query);
      return matchesProject && matchesQuery && scheduleMatchesFilter(schedule, filter);
    });
  }, [filter, projectId, search, snapshot.schedules]);

  const activeCount = snapshot.schedules.filter((schedule) => schedule.enabled).length;
  const failureCount = snapshot.schedules.filter((schedule) => schedule.lastStatus === 'failed' || schedule.lastStatus === 'missed').length;
  const nextSchedule = snapshot.schedules
    .filter((schedule) => schedule.enabled && schedule.nextRunAt)
    .sort((left, right) => (left.nextRunAt ?? Number.MAX_SAFE_INTEGER) - (right.nextRunAt ?? Number.MAX_SAFE_INTEGER))[0];

  const save = async (draft: ScheduleDraft) => {
    const existing = editing === 'new' ? undefined : editing;
    const operation = existing ? controller.update : controller.create;
    const capability = existing ? snapshot.capabilities.update : snapshot.capabilities.create;
    if (!operation || !capability.available) {
      setError(capability.reason ?? '当前 Runtime 不支持保存计划任务');
      return;
    }
    setBusyId('editor');
    setError(undefined);
    try {
      if (existing) await controller.update!(existing.id, draft);
      else await controller.create!(draft);
      setEditing(undefined);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyId(undefined);
    }
  };

  const toggleEnabled = async (schedule: ScheduleRecord) => {
    if (!snapshot.capabilities.toggle.available || !controller.setEnabled) return;
    setBusyId(schedule.id);
    setError(undefined);
    try {
      await controller.setEnabled(schedule.id, !schedule.enabled);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyId(undefined);
    }
  };

  const runNow = async (schedule: ScheduleRecord) => {
    if (!snapshot.capabilities.runNow.available || !controller.runNow) return;
    setBusyId(schedule.id);
    setError(undefined);
    try {
      await controller.runNow(schedule.id);
      setFocusedScheduleId(schedule.id);
      setTab('history');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyId(undefined);
    }
  };

  const remove = async () => {
    if (!deleting || !snapshot.capabilities.remove.available || !controller.remove) return;
    setBusyId(deleting.id);
    setError(undefined);
    try {
      await controller.remove(deleting.id);
      setDeleting(undefined);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyId(undefined);
    }
  };

  const openHistory = (schedule: ScheduleRecord) => {
    setFocusedScheduleId(schedule.id);
    setTab('history');
  };

  return (
    <section className="scheduler-center-mature">
      <header className="scheduler-center-header">
        <div className="scheduler-title-block">
          <span className="scheduler-eyebrow">RUNTIME AUTOMATION</span>
          <h1>计划任务</h1>
          <p>让 HCode 在指定项目和权限边界内，按计划执行真实 Agent 工作流。</p>
        </div>
        <div className="scheduler-header-actions">
          <button className="scheduler-button subtle" disabled={loading} onClick={() => void load()}>{loading ? '同步中…' : '刷新'}</button>
          <button className="scheduler-button primary" disabled={!snapshot.capabilities.create.available || !snapshot.projects.length} title={snapshot.capabilities.create.reason} onClick={() => setEditing('new')}>＋ 新建计划</button>
          {onClose && <button className="scheduler-icon-button" onClick={onClose} aria-label="关闭">×</button>}
        </div>
      </header>

      {!snapshot.capabilities.list.available && !loading && <div className="scheduler-capability-banner"><div>⌁</div><span><strong>计划任务 Runtime 尚未接入</strong><small>{snapshot.capabilities.list.reason ?? '当前 Runtime 不支持读取计划列表。'}</small></span></div>}
      {error && <div className="scheduler-error-card top"><strong>Runtime 操作失败</strong><span>{error}</span><button onClick={() => setError(undefined)}>关闭</button></div>}

      <div className="scheduler-overview">
        <article><span className="scheduler-metric-icon active">↻</span><div><strong>{activeCount}</strong><small>已启用计划</small></div><em>{snapshot.schedules.length} 个计划</em></article>
        <article><span className="scheduler-metric-icon next">⌁</span><div><strong>{nextSchedule ? new Date(nextSchedule.nextRunAt!).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '—'}</strong><small>下一次运行</small></div><em>{nextSchedule?.name ?? 'Runtime 暂无安排'}</em></article>
        <article><span className="scheduler-metric-icon failure">!</span><div><strong>{failureCount}</strong><small>需要处理</small></div><em>{failureCount ? '查看失败运行' : '运行状态正常'}</em></article>
      </div>

      <nav className="scheduler-tabs" aria-label="计划任务视图">
        <button className={tab === 'schedules' ? 'active' : ''} onClick={() => setTab('schedules')}>计划 <span>{snapshot.schedules.length}</span></button>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>运行历史</button>
      </nav>

      {tab === 'schedules' ? <div className="scheduler-schedules-pane">
        <div className="scheduler-toolbar">
          <div className="scheduler-search"><span>⌕</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索计划、项目或提示词…" /></div>
          <select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="all">全部项目</option>{snapshot.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
          <select value={filter} onChange={(event) => setFilter(event.target.value as ScheduleFilter)}><option value="all">全部状态</option><option value="active">已启用</option><option value="paused">已暂停</option><option value="failed">需要处理</option></select>
          <div className="scheduler-view-switch"><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label="列表视图">☷</button><button className={view === 'calendar' ? 'active' : ''} onClick={() => setView('calendar')} aria-label="月历视图">▦</button></div>
        </div>

        {view === 'calendar'
          ? <ScheduleCalendar schedules={filteredSchedules} month={calendarMonth} onMonthChange={setCalendarMonth} onSelect={(schedule) => setEditing(schedule)} />
          : <div className="scheduler-card-list">{filteredSchedules.map((schedule) => <article className="scheduler-card" key={schedule.id}>
            <div className="scheduler-card-accent"><i className={schedule.lastStatus} /></div>
            <div className="scheduler-card-main">
              <div className="scheduler-card-title"><div><h3>{schedule.name}</h3><span className={`scheduler-run-status ${schedule.lastStatus}`}><i />{STATUS_LABELS[schedule.lastStatus]}</span>{!schedule.enabled && <span className="scheduler-paused-badge">已暂停</span>}</div><p>{schedule.description ?? schedule.prompt}</p></div>
              <div className="scheduler-card-facts">
                <span><small>项目</small><strong>{schedule.projectName ?? schedule.workspaceRoot ?? schedule.projectId}</strong></span>
                <span><small>频率</small><strong>{formatSchedule(schedule)}</strong></span>
                <span><small>模型</small><strong>{schedule.modelLabel ?? schedule.modelId ?? 'Runtime 默认'}</strong></span>
                <span><small>下次运行</small><strong>{formatTimestamp(schedule.nextRunAt)}</strong></span>
              </div>
            </div>
            <div className="scheduler-card-actions">
              {!schedule.readonly && <button role="switch" aria-checked={schedule.enabled} className={`scheduler-toggle ${schedule.enabled ? 'on' : ''}`} disabled={busyId === schedule.id || !snapshot.capabilities.toggle.available} title={snapshot.capabilities.toggle.reason} onClick={() => void toggleEnabled(schedule)}><i /></button>}
              <button className="scheduler-button subtle compact" disabled={busyId === schedule.id || !snapshot.capabilities.runNow.available} title={snapshot.capabilities.runNow.reason} onClick={() => void runNow(schedule)}>{busyId === schedule.id ? '处理中…' : '立即运行'}</button>
              <button className="scheduler-button subtle compact" disabled={!snapshot.capabilities.history.available} title={snapshot.capabilities.history.reason} onClick={() => openHistory(schedule)}>历史</button>
              {!schedule.readonly && <button className="scheduler-icon-button small" disabled={!snapshot.capabilities.update.available} title={snapshot.capabilities.update.reason ?? '编辑'} onClick={() => setEditing(schedule)}>✎</button>}
              {!schedule.readonly && <button className="scheduler-icon-button small danger" disabled={!snapshot.capabilities.remove.available} title={snapshot.capabilities.remove.reason ?? '删除'} onClick={() => setDeleting(schedule)}>×</button>}
            </div>
          </article>)}</div>}

        {!loading && filteredSchedules.length === 0 && <div className="scheduler-empty-state"><div>◌</div><strong>{snapshot.schedules.length ? '没有匹配的计划' : '尚未创建计划任务'}</strong><p>{snapshot.capabilities.create.available ? '创建计划，让 HCode 在指定时间执行项目工作。' : '等待 Runtime 提供计划任务能力后，可在这里管理自动化。'}</p>{snapshot.capabilities.create.available && snapshot.projects.length > 0 && <button className="scheduler-button primary" onClick={() => setEditing('new')}>创建第一个计划</button>}</div>}
      </div> : <RunHistory controller={controller} capabilities={snapshot.capabilities} projects={snapshot.projects} schedules={snapshot.schedules} initialProjectId={initialProjectId} focusedScheduleId={focusedScheduleId} onClearFocusedSchedule={() => setFocusedScheduleId(undefined)} onOpenTask={onOpenTask} />}

      {editing && <ScheduleEditor schedule={editing === 'new' ? undefined : editing} projects={snapshot.projects} models={snapshot.models} timeZones={snapshot.timeZones ?? [Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC']} busy={busyId === 'editor'} onCancel={() => setEditing(undefined)} onSubmit={(draft) => void save(draft)} />}
      {deleting && <DeleteScheduleDialog schedule={deleting} busy={busyId === deleting.id} onCancel={() => setDeleting(undefined)} onConfirm={() => void remove()} />}
    </section>
  );
}

export { SchedulerCenter };

