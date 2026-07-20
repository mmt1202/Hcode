import { useMemo, useState } from 'react';
import { ChevronIcon, EditIcon, FolderIcon, MoreIcon, PanelIcon, PinIcon, PlusIcon, SearchIcon } from './icons';
import { filterTasks, groupTasksByCwd, projectName, taskLabel, visibleTasks } from './model';
import { TaskContextMenu } from './TaskContextMenu';
import { TaskStatusBadge } from './TaskStatusBadge';
import type { ProjectNavigationProps, ProjectNavigationTask } from './types';
import './project-navigation.css';

type MenuState = { task: ProjectNavigationTask; x: number; y: number } | null;

export function ProjectNavigation({ tasks, activeTaskId, selectedProjectCwd, controller, className = '', defaultCollapsed = false, showArchived = false }: ProjectNavigationProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState<MenuState>(null);
  const [renameTask, setRenameTask] = useState<ProjectNavigationTask | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(() => new Set());
  const materializedTasks = useMemo(() => visibleTasks(tasks, showArchived), [showArchived, tasks]);
  const filteredTasks = useMemo(() => filterTasks(materializedTasks, query), [materializedTasks, query]);
  const groups = useMemo(() => groupTasksByCwd(filteredTasks), [filteredTasks]);

  const openMenu = (task: ProjectNavigationTask, x: number, y: number) => setMenu({ task, x, y });
  const beginRename = (task: ProjectNavigationTask) => {
    setRenameTask(task);
    setRenameValue(taskLabel(task));
  };
  const submitRename = () => {
    const name = renameValue.trim();
    if (renameTask && name) void controller.renameTask(renameTask.id, name);
    setRenameTask(null);
  };
  const toggleProject = (cwd: string) => setCollapsedProjects((current) => {
    const next = new Set(current);
    if (next.has(cwd)) next.delete(cwd); else next.add(cwd);
    return next;
  });

  return (
    <aside className={`hcode-project-navigation ${collapsed ? 'is-collapsed' : ''} ${className}`} aria-label="项目与任务">
      <header className="hcode-project-navigation__header">
        <div className="hcode-project-navigation__brand"><span>H</span><strong>项目</strong></div>
        <button className="hcode-nav-icon-button" title={collapsed ? '展开侧栏' : '折叠侧栏'} onClick={() => setCollapsed((value) => !value)}><PanelIcon /></button>
      </header>

      <div className="hcode-project-navigation__actions">
        <button className="hcode-new-task" onClick={() => void controller.createTask(selectedProjectCwd)}><PlusIcon /><span>新建任务</span></button>
        <button className="hcode-nav-icon-button hcode-open-project" title="打开项目" onClick={() => void controller.openProject()}><FolderIcon /></button>
      </div>

      <div className="hcode-task-search">
        <SearchIcon />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索任务或路径" aria-label="搜索任务" />
        {query && <button onClick={() => setQuery('')} aria-label="清除搜索">×</button>}
      </div>

      <div className="hcode-project-navigation__scroll">
        {groups.length === 0 ? (
          <div className="hcode-project-navigation__empty"><SearchIcon /><span>{query ? '没有匹配的任务' : '暂无已创建的任务'}</span></div>
        ) : groups.map((group) => {
          const projectCollapsed = collapsedProjects.has(group.cwd);
          return (
            <section className="hcode-project-group" key={group.cwd}>
              <button className="hcode-project-group__heading" onClick={() => toggleProject(group.cwd)} title={group.cwd}>
                <ChevronIcon className={projectCollapsed ? '' : 'is-open'} /><FolderIcon /><span>{group.name}</span><small>{group.tasks.length}</small>
              </button>
              {!projectCollapsed && <div className="hcode-project-group__tasks">{group.tasks.map((task) => (
                <div
                  key={task.id}
                  className={`hcode-task-row ${task.id === activeTaskId ? 'is-active' : ''}`}
                  onClick={() => void controller.selectTask(task.id)}
                  onContextMenu={(event) => { event.preventDefault(); openMenu(task, event.clientX, event.clientY); }}
                >
                  <span className="hcode-task-row__rail">{task.pinned ? <PinIcon /> : <i className={`hcode-task-dot hcode-task-dot--${task.status}`} />}</span>
                  <span className="hcode-task-row__content"><strong>{taskLabel(task)}</strong><small>{new Date(task.updatedAt * 1000).toLocaleDateString()}</small></span>
                  <span className="hcode-task-row__meta">{task.unread && <i className="hcode-task-unread" />}<TaskStatusBadge status={task.status} /></span>
                  <button className="hcode-task-row__more" aria-label={`${taskLabel(task)}菜单`} onClick={(event) => { event.stopPropagation(); const rect = event.currentTarget.getBoundingClientRect(); openMenu(task, rect.right - 176, rect.bottom + 4); }}><MoreIcon /></button>
                </div>
              ))}</div>}
            </section>
          );
        })}
      </div>

      <footer className="hcode-project-navigation__footer" title={selectedProjectCwd ?? '尚未选择项目'}><FolderIcon /><span>{selectedProjectCwd ? projectName(selectedProjectCwd) : '选择项目目录'}</span></footer>

      {menu && <TaskContextMenu task={menu.task} anchor={{ x: menu.x, y: menu.y }} onClose={() => setMenu(null)} onRename={() => beginRename(menu.task)} onArchive={() => void controller.archiveTask(menu.task.id)} onRestore={controller.restoreTask ? () => void controller.restoreTask?.(menu.task.id) : undefined} onTogglePin={() => void controller.setTaskPinned(menu.task.id, !menu.task.pinned)} />}
      {renameTask && <div className="hcode-rename-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRenameTask(null); }}><form className="hcode-rename-dialog" onSubmit={(event) => { event.preventDefault(); submitRename(); }}><div><EditIcon /><strong>重命名任务</strong></div><input autoFocus value={renameValue} onChange={(event) => setRenameValue(event.target.value)} onFocus={(event) => event.currentTarget.select()} /><footer><button type="button" onClick={() => setRenameTask(null)}>取消</button><button type="submit" disabled={!renameValue.trim()}>保存</button></footer></form></div>}
    </aside>
  );
}

export type { ProjectNavigationController, ProjectNavigationProps, ProjectNavigationTask, ProjectTaskGroup, TaskStatus } from './types';
export { filterTasks, groupTasksByCwd, visibleTasks } from './model';
