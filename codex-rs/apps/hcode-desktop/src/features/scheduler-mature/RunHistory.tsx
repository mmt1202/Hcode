import { useCallback, useEffect, useMemo, useState } from 'react';
import { RunLogDrawer } from './RunLogDrawer';
import type {
  ScheduleRecord,
  ScheduleRunQuery,
  ScheduleRunRecord,
  ScheduleRunStatus,
  SchedulerCapabilities,
  SchedulerCenterController,
  SchedulerProjectOption,
} from './types';

interface RunHistoryProps {
  controller: SchedulerCenterController;
  capabilities: SchedulerCapabilities;
  projects: SchedulerProjectOption[];
  schedules: ScheduleRecord[];
  initialProjectId?: string;
  focusedScheduleId?: string;
  onClearFocusedSchedule?(): void;
  onOpenTask?(threadId: string): void;
}

type HistoryRange = 'all' | 'day' | 'week' | 'month';

const STATUS_LABELS: Record<ScheduleRunStatus, string> = {
  queued: '排队中',
  running: '执行中',
  succeeded: '成功',
  failed: '失败',
  cancelled: '已取消',
  missed: '已错过',
};

function rangeStart(range: HistoryRange): number | undefined {
  if (range === 'all') return undefined;
  const days = range === 'day' ? 1 : range === 'week' ? 7 : 30;
  return Date.now() - days * 24 * 60 * 60 * 1_000;
}

function formatTime(value?: number): string {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—';
}

function formatDuration(value?: number): string {
  if (value === undefined) return '—';
  const seconds = Math.max(0, Math.round(value / 1_000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export function RunHistory({
  controller,
  capabilities,
  projects,
  schedules,
  initialProjectId,
  focusedScheduleId,
  onClearFocusedSchedule,
  onOpenTask,
}: RunHistoryProps) {
  const [runs, setRuns] = useState<ScheduleRunRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<string>();
  const [projectId, setProjectId] = useState(initialProjectId ?? 'all');
  const [status, setStatus] = useState<ScheduleRunStatus | 'all'>('all');
  const [range, setRange] = useState<HistoryRange>('week');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string>();
  const [selectedRun, setSelectedRun] = useState<ScheduleRunRecord>();
  const [retryingId, setRetryingId] = useState<string>();

  const query = useMemo<ScheduleRunQuery>(() => ({
    scheduleId: focusedScheduleId,
    projectId: projectId === 'all' ? undefined : projectId,
    status: status === 'all' ? undefined : status,
    from: rangeStart(range),
    limit: 50,
  }), [focusedScheduleId, projectId, range, status]);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!capabilities.history.available || !controller.listRuns) {
      setRuns([]);
      setNextCursor(undefined);
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      const page = await controller.listRuns(query, signal);
      if (!signal?.aborted) {
        setRuns(page.data);
        setNextCursor(page.nextCursor);
      }
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [capabilities.history.available, controller, query]);

  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal);
    return () => abort.abort();
  }, [load]);

  const loadMore = async () => {
    if (!nextCursor || !controller.listRuns) return;
    setLoadingMore(true);
    setError(undefined);
    try {
      const page = await controller.listRuns({ ...query, cursor: nextCursor });
      setRuns((current) => {
        const ids = new Set(current.map((run) => run.id));
        return [...current, ...page.data.filter((run) => !ids.has(run.id))];
      });
      setNextCursor(page.nextCursor);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoadingMore(false);
    }
  };

  const retry = async (run: ScheduleRunRecord) => {
    if (!capabilities.retry.available || !controller.retryRun) return;
    setRetryingId(run.id);
    setError(undefined);
    try {
      const next = await controller.retryRun(run.id);
      setSelectedRun(next);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setRetryingId(undefined);
    }
  };

  const filteredRuns = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    if (!normalized) return runs;
    return runs.filter((run) => `${run.scheduleName} ${run.projectName ?? ''} ${run.summary ?? ''} ${run.error ?? ''}`.toLowerCase().includes(normalized));
  }, [runs, search]);

  const focusedSchedule = schedules.find((schedule) => schedule.id === focusedScheduleId);

  if (!capabilities.history.available) {
    return <div className="scheduler-empty-state capability"><div>↻</div><strong>运行历史尚未接入</strong><p>{capabilities.history.reason ?? '当前 Runtime 不支持读取计划任务运行历史。'}</p></div>;
  }

  return (
    <section className="scheduler-history">
      <div className="scheduler-history-toolbar">
        <div className="scheduler-search"><span>⌕</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索计划、项目或运行摘要…" /></div>
        <select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="all">全部项目</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
        <select value={status} onChange={(event) => setStatus(event.target.value as ScheduleRunStatus | 'all')}><option value="all">全部状态</option>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        <select value={range} onChange={(event) => setRange(event.target.value as HistoryRange)}><option value="day">最近 24 小时</option><option value="week">最近 7 天</option><option value="month">最近 30 天</option><option value="all">全部时间</option></select>
        <button className="scheduler-button subtle compact" disabled={loading} onClick={() => void load()}>{loading ? '同步中…' : '刷新'}</button>
      </div>

      {focusedSchedule && <div className="scheduler-filter-chip"><span>仅显示</span><strong>{focusedSchedule.name}</strong><button onClick={onClearFocusedSchedule} aria-label="清除计划筛选">×</button></div>}
      {error && <div className="scheduler-error-card inline"><strong>Runtime 操作失败</strong><span>{error}</span><button onClick={() => void load()}>重试</button></div>}

      <div className="scheduler-history-table">
        <div className="scheduler-history-head"><span>运行状态</span><span>计划 / 项目</span><span>触发</span><span>开始时间</span><span>耗时</span><span /></div>
        {filteredRuns.map((run) => (
          <button key={run.id} className="scheduler-history-row" onClick={() => setSelectedRun(run)}>
            <span><span className={`scheduler-run-status ${run.status}`}><i />{STATUS_LABELS[run.status]}</span></span>
            <span className="scheduler-history-name"><strong>{run.scheduleName}</strong><small>{run.projectName ?? run.projectId ?? '未提供项目'}{run.error ? ` · ${run.error}` : run.summary ? ` · ${run.summary}` : ''}</small></span>
            <span>{run.trigger === 'scheduled' ? '计划触发' : run.trigger === 'retry' ? '失败重试' : '手动执行'}</span>
            <span>{formatTime(run.startedAt ?? run.queuedAt)}</span>
            <span className="scheduler-mono">{formatDuration(run.durationMs)}</span>
            <span className="scheduler-row-arrow">›</span>
          </button>
        ))}
      </div>

      {!loading && filteredRuns.length === 0 && <div className="scheduler-empty-state compact"><div>◎</div><strong>没有匹配的运行记录</strong><p>调整筛选条件，或等待 Runtime 上报真实执行历史。</p></div>}
      {nextCursor && <button className="scheduler-load-more" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? '加载中…' : '加载更多运行记录'}</button>}

      {selectedRun && <RunLogDrawer run={selectedRun} controller={controller} capabilities={capabilities} retrying={retryingId === selectedRun.id} onRetry={(run) => void retry(run)} onClose={() => setSelectedRun(undefined)} onOpenTask={onOpenTask} />}
    </section>
  );
}

