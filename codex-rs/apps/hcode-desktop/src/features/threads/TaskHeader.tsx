import { useAppStore } from '@/stores/appStore';

export default function TaskHeader() {
  const activeThreadId = useAppStore((state) => state.activeThreadId);
  const task = useAppStore((state) => activeThreadId ? state.threads.get(activeThreadId) ?? null : null);
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen);

  if (!task) return null;

  const title = task.name ?? task.preview;
  if (!title.trim()) return null;
  const project = task.cwd.split(/[\\/]/).filter(Boolean).at(-1) ?? task.cwd;

  return (
    <header className="task-header">
      <div className="task-header-title">
        <span className="task-project">▱ {project}</span>
        <span className="task-divider">/</span>
        <strong className="truncate">{title}</strong>
      </div>
      <div className="task-header-actions">
        <button className="btn btn-ghost btn-sm" title="搜索此任务">⌕</button>
        <button className="btn btn-ghost btn-sm" title="显示 Inspector" onClick={() => setInspectorOpen(true)}>▤</button>
      </div>
    </header>
  );
}
