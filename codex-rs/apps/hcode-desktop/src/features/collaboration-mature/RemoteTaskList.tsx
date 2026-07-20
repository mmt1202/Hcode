import { useMemo, useState } from 'react';
import type {
  CollaborationCapability,
  RemoteTaskRecord,
  RemoteTaskStatus,
} from './types';

const STATUS_LABEL: Record<RemoteTaskStatus, string> = {
  queued: '排队中',
  running: '执行中',
  waitingForApproval: '等待审批',
  paused: '已暂停',
  completed: '已完成',
  failed: '失败',
  cancelled: '已取消',
};

type TaskFilter = 'active' | 'all' | 'completed';

function formatRelativeTime(timestamp: number) {
  const delta = Math.max(0, Date.now() - timestamp);
  if (delta < 60_000) return '刚刚';
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)} 分钟前`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)} 小时前`;
  return new Date(timestamp).toLocaleDateString();
}

interface RemoteTaskListProps {
  tasks: RemoteTaskRecord[];
  selectedId?: string;
  loading: boolean;
  listCapability: CollaborationCapability;
  onSelect(taskId: string): void;
}

export function RemoteTaskList({
  tasks,
  selectedId,
  loading,
  listCapability,
  onSelect,
}: RemoteTaskListProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<TaskFilter>('active');
  const visibleTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return tasks.filter((task) => {
      const completed = task.status === 'completed' || task.status === 'cancelled';
      const matchesFilter =
        filter === 'all' ||
        (filter === 'completed' ? completed : !completed);
      const haystack = `${task.title} ${task.summary ?? ''} ${task.projectName} ${task.assignee?.displayName ?? ''}`.toLocaleLowerCase();
      return matchesFilter && (!normalizedQuery || haystack.includes(normalizedQuery));
    });
  }, [filter, query, tasks]);

  return (
    <aside className="collab-task-pane">
      <div className="collab-pane-heading">
        <div>
          <span className="collab-kicker">REMOTE QUEUE</span>
          <h2>远程任务</h2>
        </div>
        <span className="collab-count">{tasks.length}</span>
      </div>
      <label className="collab-search">
        <span aria-hidden="true">⌕</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索任务、项目或成员…"
        />
      </label>
      <div className="collab-filter" role="tablist" aria-label="任务状态筛选">
        {([
          ['active', '进行中'],
          ['all', '全部'],
          ['completed', '已结束'],
        ] as Array<[TaskFilter, string]>).map(([value, label]) => (
          <button
            type="button"
            role="tab"
            aria-selected={filter === value}
            key={value}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="collab-task-list">
        {visibleTasks.map((task) => (
          <button
            type="button"
            key={task.id}
            className={`collab-task-row ${selectedId === task.id ? 'selected' : ''}`}
            onClick={() => onSelect(task.id)}
          >
            <span className={`collab-task-rail ${task.status}`} />
            <span className="collab-task-copy">
              <span className="collab-task-title">
                <strong>{task.title}</strong>
                <time>{formatRelativeTime(task.updatedAt)}</time>
              </span>
              <small>{task.projectName}</small>
              <span className="collab-task-meta">
                <em className={task.status}>{STATUS_LABEL[task.status]}</em>
                <span>{task.assignee?.displayName ?? '未指派'}</span>
                {!!task.approvalCount && <b>{task.approvalCount} 项待审批</b>}
              </span>
            </span>
          </button>
        ))}
        {!loading && listCapability.available && visibleTasks.length === 0 && (
          <div className="collab-empty compact">
            <span aria-hidden="true">↗</span>
            <strong>{tasks.length ? '没有匹配的任务' : '暂无远程任务'}</strong>
            <p>{tasks.length ? '尝试更改筛选条件。' : '远程 Runtime 返回的任务会出现在这里。'}</p>
          </div>
        )}
        {!loading && !listCapability.available && (
          <div className="collab-unavailable compact">
            <strong>远程任务不可用</strong>
            <p>{listCapability.reason ?? '当前 Runtime 未提供远程任务列表。'}</p>
          </div>
        )}
        {loading && <div className="collab-loading-lines"><i /><i /><i /></div>}
      </div>
    </aside>
  );
}

export { STATUS_LABEL as REMOTE_TASK_STATUS_LABEL };

