import { Archive, Box, ChevronDown, Copy, Ellipsis, FileDiff, GitFork, PanelRight, Pencil, Search, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function TaskHeader({
  cwd,
  inspectorVisible,
  onArchive,
  onDelete,
  onFork,
  onOpenDiff,
  onOpenSearch,
  onRename,
  onToggleInspector,
  title,
}: {
  cwd: string | null;
  inspectorVisible: boolean;
  onArchive: () => void;
  onDelete: () => void;
  onFork: () => void;
  onOpenDiff: () => void;
  onOpenSearch: () => void;
  onRename: (name: string) => Promise<void>;
  onToggleInspector: () => void;
  title: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [name, setName] = useState(title);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => setName(title), [title]);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, []);

  const menuAction = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  return (
    <>
      <header className="task-header">
        <div className="task-heading">
          <Box size={18} />
          <div title={cwd ?? undefined}><strong>{title}</strong></div>
          <div className="task-menu-anchor" ref={menuRef}>
            <button className="task-icon-button" type="button" aria-label="任务操作" aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}><Ellipsis size={18} /></button>
            {menuOpen ? (
              <div className="task-action-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => menuAction(() => setRenameOpen(true))}><Pencil size={16} /><span>重命名任务</span><kbd>Ctrl+Alt+R</kbd></button>
                <button type="button" role="menuitem" onClick={() => menuAction(onArchive)}><Archive size={16} /><span>归档任务</span></button>
                <div className="desktop-menu-divider" />
                <button type="button" role="menuitem" onClick={() => menuAction(onFork)}><GitFork size={16} /><span>打开侧边任务</span></button>
                <button type="button" role="menuitem" onClick={() => menuAction(() => void navigator.clipboard.writeText(title))}><Copy size={16} /><span>复制任务名称</span></button>
                <div className="desktop-menu-divider" />
                <button className="danger" type="button" role="menuitem" onClick={() => menuAction(onDelete)}><Trash2 size={16} /><span>删除任务</span></button>
              </div>
            ) : null}
          </div>
        </div>
        <div className="task-header-actions">
          <button type="button" aria-label="搜索" onClick={onOpenSearch}><Search size={17} /></button>
          <button type="button" aria-label="查看更改" onClick={onOpenDiff}><FileDiff size={17} /></button>
          <button type="button" aria-label="切换上下文面板" aria-pressed={inspectorVisible} onClick={onToggleInspector}><PanelRight size={17} /></button>
          <button className="task-mode-button" type="button"><span className="task-mode-mark">H</span><ChevronDown size={14} /></button>
        </div>
      </header>
      {renameOpen ? (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setRenameOpen(false)}>
          <form className="rename-dialog" onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            void onRename(name.trim()).then(() => setRenameOpen(false));
          }}>
            <button className="dialog-close" type="button" aria-label="关闭" onClick={() => setRenameOpen(false)}><X size={19} /></button>
            <h2>重命名任务</h2>
            <p>保持简短且易于识别</p>
            <input autoFocus value={name} onChange={(event) => setName(event.target.value)} />
            <footer><button type="button" onClick={() => setRenameOpen(false)}>取消</button><button className="primary" type="submit">保存</button></footer>
          </form>
        </div>
      ) : null}
    </>
  );
}
