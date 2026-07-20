export type TaskStatus =
  | 'idle'
  | 'working'
  | 'waiting'
  | 'completed'
  | 'failed';

export interface ProjectNavigationTask {
  id: string;
  cwd: string;
  title: string | null;
  preview: string;
  updatedAt: number;
  materialized: boolean;
  status: TaskStatus;
  pinned: boolean;
  archived: boolean;
  unread?: boolean;
}

export interface ProjectNavigationController {
  createTask(cwd: string | null): void | Promise<void>;
  openProject(): void | Promise<void>;
  selectTask(taskId: string): void | Promise<void>;
  renameTask(taskId: string, name: string): void | Promise<void>;
  archiveTask(taskId: string): void | Promise<void>;
  restoreTask?(taskId: string): void | Promise<void>;
  setTaskPinned(taskId: string, pinned: boolean): void | Promise<void>;
}

export interface ProjectNavigationProps {
  tasks: readonly ProjectNavigationTask[];
  activeTaskId: string | null;
  selectedProjectCwd: string | null;
  controller: ProjectNavigationController;
  className?: string;
  defaultCollapsed?: boolean;
  showArchived?: boolean;
}

export interface ProjectTaskGroup {
  cwd: string;
  name: string;
  tasks: ProjectNavigationTask[];
}
