import type { Thread } from "../../generated/app-server/v2/Thread";

export interface ProjectSessionNode {
  id: string;
  title: string;
  preview: string | null;
  updatedAt: number;
  archived: boolean;
  thread: Thread;
}

export interface ProjectNode {
  cwd: string;
  name: string;
  sessions: ProjectSessionNode[];
  updatedAt: number;
}

function normalizeWorkspacePath(path: string) {
  const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "");
  return /^[a-z]:\//i.test(normalized) ? normalized.toLowerCase() : normalized;
}

function projectName(cwd: string) {
  return cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd;
}

function sessionTitle(thread: Thread) {
  return (thread.name ?? thread.preview).trim() || null;
}

export function groupThreadsByProject(
  threads: Thread[],
  workspaceRoots: string[],
  archived = false,
): ProjectNode[] {
  const projects = new Map<string, ProjectNode>();

  function ensureProject(cwd: string) {
    const key = normalizeWorkspacePath(cwd);
    const existing = projects.get(key);
    if (existing) {
      return existing;
    }

    const project: ProjectNode = {
      cwd,
      name: projectName(cwd),
      sessions: [],
      updatedAt: 0,
    };
    projects.set(key, project);
    return project;
  }

  for (const workspaceRoot of workspaceRoots) {
    if (workspaceRoot.trim()) {
      ensureProject(workspaceRoot);
    }
  }

  for (const thread of threads) {
    const title = sessionTitle(thread);
    if (!title) {
      continue;
    }

    const project = ensureProject(thread.cwd);
    const updatedAt = thread.recencyAt ?? thread.updatedAt;
    project.sessions.push({
      id: thread.id,
      title,
      preview: thread.preview.trim() || null,
      updatedAt,
      archived,
      thread,
    });
    project.updatedAt = Math.max(project.updatedAt, updatedAt);
  }

  for (const project of projects.values()) {
    project.sessions.sort((left, right) => right.updatedAt - left.updatedAt);
  }

  return [...projects.values()].sort((left, right) => {
    if (left.updatedAt !== right.updatedAt) {
      return right.updatedAt - left.updatedAt;
    }
    return left.name.localeCompare(right.name, "zh-CN");
  });
}
