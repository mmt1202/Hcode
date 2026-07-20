// 侧边栏增强 - 右键菜单处理逻辑
import { useState } from "react";
import { Edit2, Trash2, FolderPlus, MessageSquarePlus, FolderCog, Archive } from "lucide-react";
import type { ContextMenuItem } from "../layout/ContextMenu";
import type { ProjectNode } from "../threads/projectTree";

export interface SidebarContextMenuHandlers {
  onCreateProject: () => void;
  onRenameProject: (cwd: string, currentName: string) => void;
  onDeleteProject: (cwd: string) => void;
  onCreateThread: (projectCwd: string) => void;
  onRenameThread: (threadId: string, currentName: string) => void;
  onDeleteThread: (threadId: string) => void;
  onArchiveThread: (threadId: string) => void;
  onMoveThread: (threadId: string, targetProjectCwd: string) => void;
}

export function useProjectContextMenu(
  project: ProjectNode,
  handlers: SidebarContextMenuHandlers
): ContextMenuItem[] {
  return [
    {
      id: "new-thread",
      label: "新建对话",
      icon: <MessageSquarePlus size={16} />,
      onClick: () => handlers.onCreateThread(project.cwd),
    },
    {
      id: "divider-1",
      divider: true,
      label: "",
    },
    {
      id: "rename",
      label: "重命名项目",
      icon: <Edit2 size={16} />,
      onClick: () => handlers.onRenameProject(project.cwd, project.name),
    },
    {
      id: "settings",
      label: "项目设置",
      icon: <FolderCog size={16} />,
      onClick: () => {
        // TODO: 打开项目设置
      },
    },
    {
      id: "divider-2",
      divider: true,
      label: "",
    },
    {
      id: "delete",
      label: "删除项目",
      icon: <Trash2 size={16} />,
      danger: true,
      onClick: () => handlers.onDeleteProject(project.cwd),
    },
  ];
}

export function useThreadContextMenu(
  threadId: string,
  threadTitle: string,
  currentProjectCwd: string,
  projects: ProjectNode[],
  handlers: SidebarContextMenuHandlers
): ContextMenuItem[] {
  const moveSubmenu: ContextMenuItem[] = projects
    .filter((p) => p.cwd !== currentProjectCwd)
    .map((p) => ({
      id: `move-to-${p.cwd}`,
      label: p.name,
      onClick: () => handlers.onMoveThread(threadId, p.cwd),
    }));

  return [
    {
      id: "rename",
      label: "重命名",
      icon: <Edit2 size={16} />,
      onClick: () => handlers.onRenameThread(threadId, threadTitle),
    },
    {
      id: "move",
      label: "移动到项目",
      icon: <FolderPlus size={16} />,
      submenu: moveSubmenu.length > 0 ? moveSubmenu : undefined,
      disabled: moveSubmenu.length === 0,
    },
    {
      id: "divider-1",
      divider: true,
      label: "",
    },
    {
      id: "archive",
      label: "归档",
      icon: <Archive size={16} />,
      onClick: () => handlers.onArchiveThread(threadId),
    },
    {
      id: "delete",
      label: "删除",
      icon: <Trash2 size={16} />,
      danger: true,
      onClick: () => handlers.onDeleteThread(threadId),
    },
  ];
}
