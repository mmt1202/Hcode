import { useEffect, useState } from 'react';
import type {
  ScheduleRunLog,
  ScheduleRunRecord,
  SchedulerCapabilities,
  SchedulerCenterController,
} from './types';

interface RunLogDrawerProps {
  run: ScheduleRunRecord;
  controller: SchedulerCenterController;
  capabilities: SchedulerCapabilities;
  retrying: boolean;
  onClose(): void;
  onRetry(run: ScheduleRunRecord): void;
  onOpenTask?(threadId: string): void;
}

function formatTimestamp(value?: number): string {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—';
}

function formatDuration(value?: number): string {
  if (value === undefined) return '—';
  if (value < 1_000) return `${value} ms`;
  const seconds = Math.round(value / 1_000);
  return seconds < 60 ? `${seconds} 秒` : `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`;
}

export function RunLogDrawer({
  run,
  controller,
  capabilities,
  retrying,
  onClose,
  onRetry,
  onOpenTask,
}: RunLogDrawerProps) {
  const [log, setLog] = useState<ScheduleRunLog>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const abort = new AbortController();
    setLog(undefined);
    setError(undefined);
    if (!capabilities.logs.available || !controller.getRunLog) return () => abort.abort();
    setLoading(true);
    controller.getRunLog(run.id, abort.signal)
      .then((next) => { if (!abort.signal.aborted) setLog(next); })
      .catch((reason: unknown) => {
        if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason));
      })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [capabilities.logs.available, controller, run.id]);

  const retryReason = capabilities.retry.available
    ? undefined
    : capabilities.retry.reason ?? '当前 Runtime 不支持失败重试';

  return (
    <div className="scheduler-overlay align-right" onMouseDown={onClose}>
      <aside className="scheduler-run-log" role="dialog" aria-modal="true" aria-labelledby="scheduler-log-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="scheduler-log-header">
          <div>
            <span className="scheduler-eyebrow">EXECUTION TRACE</span>
            <h2 id="scheduler-log-title">运行详情</h2>
            <p className="scheduler-mono">{run.id}</p>
          </div>
          <button className="scheduler-icon-button" onClick={onClose} aria-label="关闭">×</button>
        </header>

        <div className="scheduler-log-scroll">
          <section className="scheduler-run-hero">
            <div className={`scheduler-run-status large ${run.status}`}><i />{run.status}</div>
            <h3>{run.scheduleName}</h3>
            <p>{run.summary ?? run.error ?? 'Runtime 未提供本次运行摘要。'}</p>
            <div className="scheduler-run-meta-grid">
              <div><span>触发方式</span><strong>{run.trigger}</strong></div>
              <div><span>执行次数</span><strong>第 {run.attempt} 次</strong></div>
              <div><span>开始时间</span><strong>{formatTimestamp(run.startedAt ?? run.queuedAt)}</strong></div>
              <div><span>执行耗时</span><strong>{formatDuration(run.durationMs)}</strong></div>
            </div>
            <div className="scheduler-inline-actions">
              {run.threadId && onOpenTask && <button className="scheduler-button subtle" onClick={() => onOpenTask(run.threadId!)}>打开对应任务</button>}
              {run.status === 'failed' && <button className="scheduler-button primary" disabled={retrying || !capabilities.retry.available} title={retryReason} onClick={() => onRetry(run)}>{retrying ? '重试中…' : '重试本次运行'}</button>}
            </div>
          </section>

          {!capabilities.logs.available && <div className="scheduler-capability-card"><strong>日志详情尚未接入</strong><span>{capabilities.logs.reason ?? '当前 Runtime 不支持读取运行日志。'}</span></div>}
          {loading && <div className="scheduler-log-loading"><i /><span>正在从 Runtime 读取执行日志…</span></div>}
          {error && <div className="scheduler-error-card"><strong>日志读取失败</strong><span>{error}</span></div>}

          {log?.prompt && <section className="scheduler-log-section"><header><span>01</span><h3>执行提示词</h3></header><div className="scheduler-log-prose">{log.prompt}</div></section>}
          {(log?.summary || run.error) && <section className="scheduler-log-section"><header><span>02</span><h3>{run.status === 'failed' ? '错误摘要' : '执行摘要'}</h3></header><div className={run.status === 'failed' ? 'scheduler-log-prose error' : 'scheduler-log-prose'}>{log?.summary ?? run.error}</div></section>}
          {!!log?.toolCalls?.length && <section className="scheduler-log-section"><header><span>03</span><h3>工具调用</h3></header><div className="scheduler-tool-trace">{log.toolCalls.map((tool) => <div key={tool.id}><i className={tool.status} /><span><strong>{tool.name}</strong><small>{tool.summary ?? tool.status}</small></span><em>{tool.status}</em></div>)}</div></section>}
          {!!log?.changedFiles?.length && <section className="scheduler-log-section"><header><span>04</span><h3>文件变更</h3></header><div className="scheduler-file-trace">{log.changedFiles.map((file) => <div key={file.path}><code>{file.path}</code><span><ins>+{file.additions ?? 0}</ins><del>-{file.deletions ?? 0}</del></span></div>)}</div></section>}
          {log?.stdout && <section className="scheduler-log-section"><header><span>05</span><h3>标准输出</h3></header><pre className="scheduler-terminal-log">{log.stdout}</pre></section>}
          {log?.stderr && <section className="scheduler-log-section"><header><span>06</span><h3>错误输出</h3></header><pre className="scheduler-terminal-log error">{log.stderr}</pre></section>}
        </div>
      </aside>
    </div>
  );
}

