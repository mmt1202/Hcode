import { useAppStore } from '@/stores/appStore';

export function DesktopTaskHeader() {
  const activeTaskId = useAppStore((state) => state.activeThreadId);
  const task = useAppStore((state) => activeTaskId ? state.threads.get(activeTaskId) ?? null : null);
  const inspectorOpen = useAppStore((state) => state.inspectorOpen);
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen);

  if (!task || !(task.name?.trim() || task.preview.trim())) return null;
  const project = task.cwd.split(/[\\/]/).filter(Boolean).at(-1) ?? task.cwd;
  const title = task.name?.trim() || task.preview.trim();

  return <header className="task-header desktop-task-header">
    <div className="task-header-title"><span className="task-project">{project}</span><span className="task-divider">/</span><strong className="truncate">{title}</strong></div>
    <div className="task-header-actions">
      <button className="btn btn-ghost btn-sm" type="button" disabled title="unavailable：当前 Runtime 未提供任务内搜索 API" aria-label="任务内搜索不可用">⌕</button>
      <button className="btn btn-ghost btn-sm" type="button" title={inspectorOpen ? '折叠 Inspector' : '显示 Inspector'} aria-pressed={inspectorOpen} onClick={() => setInspectorOpen(!inspectorOpen)}>▤</button>
    </div>
  </header>;
}
