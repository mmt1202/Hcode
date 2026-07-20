import type { TaskStatus } from './types';

const labels: Record<TaskStatus, string> = {
  idle: '空闲',
  working: '进行中',
  waiting: '等待',
  completed: '完成',
  failed: '失败',
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`hcode-task-status hcode-task-status--${status}`} title={labels[status]}><i />{labels[status]}</span>;
}
