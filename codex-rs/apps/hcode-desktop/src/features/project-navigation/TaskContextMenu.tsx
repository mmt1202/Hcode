import { useEffect, useRef } from 'react';
import { ArchiveIcon, EditIcon, PinIcon } from './icons';
import type { ProjectNavigationTask } from './types';

interface Props {
  task: ProjectNavigationTask;
  anchor: { x: number; y: number };
  onClose(): void;
  onRename(): void;
  onArchive(): void;
  onRestore?(): void;
  onTogglePin(): void;
}

export function TaskContextMenu({ task, anchor, onClose, onRename, onArchive, onRestore, onTogglePin }: Props) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('blur', onClose);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  const action = (callback: () => void) => () => { onClose(); callback(); };
  const left = Math.min(anchor.x, window.innerWidth - 184);
  const top = Math.min(anchor.y, window.innerHeight - 144);

  return (
    <div ref={menuRef} className="hcode-task-menu" role="menu" style={{ left, top }}>
      <button role="menuitem" onClick={action(onTogglePin)}><PinIcon />{task.pinned ? '取消固定' : '固定任务'}</button>
      <button role="menuitem" onClick={action(onRename)}><EditIcon />重命名</button>
      {task.archived && onRestore ? (
        <button role="menuitem" onClick={action(onRestore)}><ArchiveIcon />恢复任务</button>
      ) : (
        <button role="menuitem" onClick={action(onArchive)}><ArchiveIcon />归档任务</button>
      )}
    </div>
  );
}
