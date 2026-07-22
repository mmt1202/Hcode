import { Archive, Edit2, FolderCog, FolderOpen, FolderPlus, HardDrive, MessageSquarePlus, Trash2 } from "lucide-react";
import type { ContextMenuItem } from "../layout/ContextMenu";
import type { ProjectNode } from "../threads/projectTree";

export interface SidebarContextMenuHandlers {
  onOpenProject: (cwd: string) => void;
  onRevealProject: (cwd: string) => void;
  onRenameProject: (cwd: string, currentName: string) => void;
  onProjectSettings: (project: ProjectNode) => void;
  onRemoveProject: (cwd: string) => void;
  onCreateThread: (projectCwd: string) => void;
  onRenameThread: (threadId: string, currentName: string) => void;
  onDeleteThread: (threadId: string) => void;
  onArchiveThread: (threadId: string) => void;
  onMoveThread: (threadId: string, targetProjectCwd: string) => void;
}

export function createProjectContextMenuItems(project: ProjectNode, handlers: SidebarContextMenuHandlers): ContextMenuItem[] {
  return [
    {
      id: "open",
      label: "打开项目",
      description: "切换到该项目工作区",
      icon: <FolderOpen size={15} />,
      onClick: () => handlers.onOpenProject(project.cwd),
    },
    {
      id: "reveal",
      label: "在资源管理器中显示",
      description: project.cwd,
      icon: <HardDrive size={15} />,
      onClick: () => handlers.onRevealProject(project.cwd),
    },
    {
      id: "new-thread",
      label: "新建会话",
      description: "在当前项目中开始新任务",
      icon: <MessageSquarePlus size={15} />,
      onClick: () => handlers.onCreateThread(project.cwd),
    },
    { id: "divider-1", divider: true, label: "" },
    {
      id: "rename",
      label: "重命名显示名称",
      description: "不会修改磁盘文件夹名称",
      icon: <Edit2 size={15} />,
      onClick: () => handlers.onRenameProject(project.cwd, project.name),
    },
    {
      id: "settings",
      label: "项目设置",
      description: "查看路径并管理本地显示设置",
      icon: <FolderCog size={15} />,
      onClick: () => handlers.onProjectSettings(project),
    },
    { id: "divider-2", divider: true, label: "" },
    {
      id: "remove",
      label: "从列表移除",
      description: "不会删除项目文件或历史会话",
      icon: <Trash2 size={15} />,
      danger: true,
      onClick: () => handlers.onRemoveProject(project.cwd),
    },
  ];
}

export function createThreadContextMenuItems(
  threadId: string,
  threadTitle: string,
  currentProjectCwd: string,
  projects: ProjectNode[],
  handlers: SidebarContextMenuHandlers,
): ContextMenuItem[] {
  const moveSubmenu: ContextMenuItem[] = projects
    .filter((project) => project.cwd !== currentProjectCwd)
    .map((project) => ({
      id: `move-to-${project.cwd}`,
      label: project.name,
      description: project.cwd,
      icon: <FolderOpen size={14} />,
      onClick: () => handlers.onMoveThread(threadId, project.cwd),
    }));

  return [
    {
      id: "rename",
      label: "重命名会话",
      icon: <Edit2 size={15} />,
      onClick: () => handlers.onRenameThread(threadId, threadTitle),
    },
    {
      id: "move",
      label: "移动到项目",
      description: moveSubmenu.length ? `${moveSubmenu.length} 个可用项目` : "没有其他项目",
      icon: <FolderPlus size={15} />,
      submenu: moveSubmenu.length ? moveSubmenu : undefined,
      disabled: moveSubmenu.length === 0,
    },
    { id: "divider-1", divider: true, label: "" },
    {
      id: "archive",
      label: "归档会话",
      icon: <Archive size={15} />,
      onClick: () => handlers.onArchiveThread(threadId),
    },
    {
      id: "delete",
      label: "删除会话",
      icon: <Trash2 size={15} />,
      danger: true,
      onClick: () => handlers.onDeleteThread(threadId),
    },
  ];
}

// Transitional aliases keep existing imports stable while the callers move to the clearer builder names.
export const useProjectContextMenu = createProjectContextMenuItems;
export const useThreadContextMenu = createThreadContextMenuItems;
