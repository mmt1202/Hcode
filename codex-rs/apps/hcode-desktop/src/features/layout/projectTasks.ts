export type ProjectTaskInput = {
  id: string;
  cwd: string;
  name: string | null;
  preview: string;
  updatedAt: number;
  ephemeral: boolean;
};

export type ProjectTaskGroup = {
  cwd: string;
  name: string;
  tasks: Array<{ id: string; title: string }>;
};

export function groupTasksByProject(tasks: ProjectTaskInput[]): ProjectTaskGroup[] {
  const projects = new Map<string, ProjectTaskGroup>();

  for (const task of tasks) {
    if (task.ephemeral || (!task.name && !task.preview)) {
      continue;
    }

    const cwd = task.cwd || '未归属项目';
    const name = cwd.split(/[\\/]/).filter(Boolean).at(-1) ?? cwd;
    const project = projects.get(cwd) ?? { cwd, name, tasks: [] };
    project.tasks.push({ id: task.id, title: task.name ?? task.preview });
    projects.set(cwd, project);
  }

  return Array.from(projects.values()).map((project) => ({
    ...project,
    tasks: project.tasks.sort((left, right) => {
      const leftTask = tasks.find((task) => task.id === left.id);
      const rightTask = tasks.find((task) => task.id === right.id);
      return (rightTask?.updatedAt ?? 0) - (leftTask?.updatedAt ?? 0);
    }),
  }));
}
