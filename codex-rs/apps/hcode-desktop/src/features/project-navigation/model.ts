import type { ProjectNavigationTask, ProjectTaskGroup } from './types';

export function projectName(cwd: string): string {
  return cwd.split(/[\\/]/).filter(Boolean).at(-1) ?? cwd;
}

export function visibleTasks(
  tasks: readonly ProjectNavigationTask[],
  showArchived: boolean,
): ProjectNavigationTask[] {
  return tasks.filter((task) => task.materialized && (showArchived || !task.archived));
}

export function filterTasks(
  tasks: readonly ProjectNavigationTask[],
  query: string,
): ProjectNavigationTask[] {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...tasks];

  return tasks.filter((task) => {
    const haystack = `${task.title ?? ''}\n${task.preview}\n${task.cwd}`.toLocaleLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

export function groupTasksByCwd(tasks: readonly ProjectNavigationTask[]): ProjectTaskGroup[] {
  const groups = new Map<string, ProjectTaskGroup>();
  const sorted = [...tasks].sort((left, right) => {
    if (left.pinned !== right.pinned) return left.pinned ? -1 : 1;
    return right.updatedAt - left.updatedAt;
  });

  for (const task of sorted) {
    const cwd = task.cwd || '未归属项目';
    const group = groups.get(cwd) ?? { cwd, name: projectName(cwd), tasks: [] };
    group.tasks.push(task);
    groups.set(cwd, group);
  }

  return [...groups.values()].sort((left, right) => {
    const leftUpdated = left.tasks[0]?.updatedAt ?? 0;
    const rightUpdated = right.tasks[0]?.updatedAt ?? 0;
    return rightUpdated - leftUpdated;
  });
}

export function taskLabel(task: ProjectNavigationTask): string {
  return task.title?.trim() || task.preview.trim() || '未命名任务';
}
