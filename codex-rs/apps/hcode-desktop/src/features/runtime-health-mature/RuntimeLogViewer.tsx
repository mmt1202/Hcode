import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatTimestamp } from './formatters';
import type {
  RuntimeCapabilityAvailability,
  RuntimeHealthController,
  RuntimeLogActionRequest,
  RuntimeLogEntry,
  RuntimeLogLevel,
  RuntimeLogPage,
  RuntimeLogQuery,
  RuntimeLogSource,
} from './types';

interface RuntimeLogViewerProps {
  controller: RuntimeHealthController;
  sources: RuntimeLogSource[];
  loadCapability: RuntimeCapabilityAvailability;
  copyCapability: RuntimeCapabilityAvailability;
  exportCapability: RuntimeCapabilityAvailability;
  dataDirectoryCapability: RuntimeCapabilityAvailability;
  logFileCapability: RuntimeCapabilityAvailability;
  dataDirectoryLabel?: string;
  logFileLabel?: string;
}

const levels: RuntimeLogLevel[] = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];
const levelText: Record<RuntimeLogLevel, string> = {
  trace: 'TRACE', debug: 'DEBUG', info: 'INFO', warn: 'WARN', error: 'ERROR', fatal: 'FATAL',
};

export function RuntimeLogViewer({
  controller,
  sources,
  loadCapability,
  copyCapability,
  exportCapability,
  dataDirectoryCapability,
  logFileCapability,
  dataDirectoryLabel,
  logFileLabel,
}: RuntimeLogViewerProps) {
  const [page, setPage] = useState<RuntimeLogPage>();
  const [selectedLevels, setSelectedLevels] = useState<RuntimeLogLevel[]>(levels);
  const [source, setSource] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [includeDetails, setIncludeDetails] = useState(true);
  const [format, setFormat] = useState<RuntimeLogActionRequest['format']>('text');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyAction, setBusyAction] = useState<string>();
  const [error, setError] = useState<string>();

  const query = useMemo<RuntimeLogQuery>(() => ({
    levels: selectedLevels,
    sources: source === 'all' ? [] : [source],
    search: search.trim() || undefined,
    limit: 250,
  }), [search, selectedLevels, source]);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!loadCapability.available || !controller.loadLogs) return;
    setLoading(true);
    setError(undefined);
    try {
      const next = await controller.loadLogs(query, signal);
      if (!signal?.aborted) {
        setPage(next);
        setSelectedIds(new Set());
      }
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [controller, loadCapability.available, query]);

  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal);
    return () => abort.abort();
  }, [load]);

  useEffect(() => controller.subscribeLogs?.((incoming) => {
    setPage((current) => {
      if (!current) return { entries: incoming };
      const ids = new Set(current.entries.map((entry) => entry.id));
      const additions = incoming.filter((entry) => !ids.has(entry.id));
      return additions.length ? { ...current, entries: [...additions, ...current.entries] } : current;
    });
  }), [controller]);

  const visibleEntries = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return (page?.entries ?? []).filter((entry) => (
      selectedLevels.includes(entry.level)
      && (source === 'all' || entry.source === source)
      && (!normalizedSearch || `${entry.message} ${entry.details ?? ''} ${entry.correlationId ?? ''}`.toLowerCase().includes(normalizedSearch))
    ));
  }, [page?.entries, search, selectedLevels, source]);

  const toggleLevel = (level: RuntimeLogLevel) => {
    setSelectedLevels((current) => current.includes(level) ? current.filter((item) => item !== level) : [...current, level]);
  };
  const toggleEntry = (entryId: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(entryId)) next.delete(entryId); else next.add(entryId);
    return next;
  });

  const loadMore = async () => {
    if (!controller.loadLogs || !page?.nextCursor) return;
    setLoadingMore(true);
    setError(undefined);
    try {
      const next = await controller.loadLogs({ ...query, cursor: page.nextCursor });
      setPage((current) => current ? { ...next, entries: [...current.entries, ...next.entries] } : next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoadingMore(false);
    }
  };

  const runLogAction = async (kind: 'copy' | 'export') => {
    const handler = kind === 'copy' ? controller.copyLogs : controller.exportLogs;
    if (!handler) return;
    setBusyAction(kind);
    setError(undefined);
    try {
      await handler({
        entryIds: selectedIds.size ? [...selectedIds] : visibleEntries.map((entry) => entry.id),
        format,
        includeDetails,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyAction(undefined);
    }
  };

  const runPathAction = async (kind: 'data' | 'file') => {
    const handler = kind === 'data' ? controller.openDataDirectory : controller.revealLogFile;
    if (!handler) return;
    setBusyAction(kind);
    setError(undefined);
    try { await handler(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusyAction(undefined); }
  };

  if (!loadCapability.available || !controller.loadLogs) {
    return <section className="runtime-log-panel"><div className="runtime-health-unavailable"><strong>Runtime 日志接口不可用</strong><span>{loadCapability.reason ?? '当前 Controller 未提供日志读取能力。'}</span></div></section>;
  }

  return (
    <section className="runtime-log-panel">
      <header className="runtime-tab-header">
        <div><span className="runtime-health-kicker">LIVE RUNTIME LOG</span><h2>运行日志</h2><p>{page?.totalEstimate !== undefined ? `Runtime 估计共 ${page.totalEstimate} 条记录` : '只显示 Runtime 实际返回的日志记录'}</p></div>
        <div className="runtime-path-actions">
          <button className="runtime-health-button ghost" disabled={!dataDirectoryCapability.available || !controller.openDataDirectory || busyAction === 'data'} title={dataDirectoryCapability.reason ?? dataDirectoryLabel} onClick={() => void runPathAction('data')}>数据目录</button>
          <button className="runtime-health-button ghost" disabled={!logFileCapability.available || !controller.revealLogFile || busyAction === 'file'} title={logFileCapability.reason ?? logFileLabel} onClick={() => void runPathAction('file')}>日志文件</button>
        </div>
      </header>

      <div className="runtime-log-toolbar">
        <div className="runtime-log-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索消息、详情或关联 ID…" /></div>
        <select value={source} onChange={(event) => setSource(event.target.value)}><option value="all">全部来源</option>{sources.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
        <button className="runtime-health-button quiet" disabled={loading} onClick={() => void load()}>{loading ? '刷新中…' : '刷新'}</button>
      </div>
      <div className="runtime-log-levels">{levels.map((level) => <button key={level} className={`${level} ${selectedLevels.includes(level) ? 'active' : ''}`} aria-pressed={selectedLevels.includes(level)} onClick={() => toggleLevel(level)}><i />{levelText[level]}</button>)}</div>

      {error && <div className="runtime-inline-error" role="alert"><strong>日志操作失败</strong><span>{error}</span><button onClick={() => setError(undefined)}>关闭</button></div>}

      <div className="runtime-log-list" aria-busy={loading}>
        {visibleEntries.map((entry) => <LogRow key={entry.id} entry={entry} selected={selectedIds.has(entry.id)} onToggle={() => toggleEntry(entry.id)} />)}
        {!loading && visibleEntries.length === 0 && <div className="runtime-health-empty"><strong>没有匹配的日志</strong><span>{page?.entries.length ? '调整级别、来源或搜索条件。' : 'Runtime 尚未返回日志记录。'}</span></div>}
        {loading && !page && <div className="runtime-log-loading"><i /><span>正在读取 Runtime 日志…</span></div>}
      </div>

      <footer className="runtime-log-footer">
        <div>
          <span>{selectedIds.size ? `已选择 ${selectedIds.size} 条` : `当前 ${visibleEntries.length} 条`}</span>
          <label><input type="checkbox" checked={includeDetails} onChange={(event) => setIncludeDetails(event.target.checked)} />包含详情</label>
          <select value={format} onChange={(event) => setFormat(event.target.value as RuntimeLogActionRequest['format'])}><option value="text">纯文本</option><option value="jsonl">JSON Lines</option></select>
        </div>
        <div>
          {page?.nextCursor && <button className="runtime-health-button ghost" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? '加载中…' : '加载更早日志'}</button>}
          <button className="runtime-health-button quiet" disabled={!copyCapability.available || !controller.copyLogs || visibleEntries.length === 0 || busyAction === 'copy'} title={copyCapability.reason} onClick={() => void runLogAction('copy')}>{busyAction === 'copy' ? '复制中…' : '复制'}</button>
          <button className="runtime-health-button primary" disabled={!exportCapability.available || !controller.exportLogs || visibleEntries.length === 0 || busyAction === 'export'} title={exportCapability.reason} onClick={() => void runLogAction('export')}>{busyAction === 'export' ? '导出中…' : '导出日志'}</button>
        </div>
      </footer>
    </section>
  );
}

function LogRow({ entry, selected, onToggle }: { entry: RuntimeLogEntry; selected: boolean; onToggle: () => void }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <article className={`runtime-log-row level-${entry.level} ${selected ? 'selected' : ''}`}>
      <label><input type="checkbox" checked={selected} onChange={onToggle} aria-label={`选择日志 ${entry.id}`} /><i /></label>
      <time>{formatTimestamp(entry.timestamp, false) ?? '无时间'}</time>
      <span className="runtime-log-level">{levelText[entry.level]}</span>
      <span className="runtime-log-source">{entry.source}</span>
      <button className="runtime-log-message" onClick={() => setExpanded((current) => !current)} aria-expanded={expanded}>{entry.message}</button>
      {entry.correlationId && <code title={entry.correlationId}>{entry.correlationId}</code>}
      {expanded && (entry.details || entry.file) && <div className="runtime-log-details">{entry.file && <span>{entry.file}{entry.line !== undefined ? `:${entry.line}` : ''}</span>}{entry.details && <pre>{entry.details}</pre>}</div>}
    </article>
  );
}

