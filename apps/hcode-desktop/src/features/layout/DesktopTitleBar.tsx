import { ChevronLeft, ChevronRight, PanelLeft, Sidebar } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { WorkspaceView } from "./SideRail";
import { WindowControls } from "./WindowControls";

type MenuName = "edit" | "file" | "help" | "view";

export function DesktopTitleBar({
  canNavigateBack,
  canNavigateForward,
  onNavigateBack,
  onNavigateForward,
  onOpenCommandPalette,
  onNewThread,
  onOpenSettings,
  onOpenWorkspace,
  onSelectView,
  onToggleInspector,
  onToggleThreads,
  platform,
}: {
  canNavigateBack: boolean;
  canNavigateForward: boolean;
  onNavigateBack: () => void;
  onNavigateForward: () => void;
  onOpenCommandPalette: () => void;
  onNewThread: () => void;
  onOpenSettings: () => void;
  onOpenWorkspace: () => void;
  onSelectView: (view: WorkspaceView) => void;
  onToggleInspector: () => void;
  onToggleThreads: () => void;
  platform?: string | null;
}) {
  const [openMenu, setOpenMenu] = useState<MenuName | null>(null);
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenMenu(null);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, []);

  const run = (action: () => void) => {
    setOpenMenu(null);
    action();
  };
  const edit = (command: "copy" | "cut" | "paste" | "redo" | "selectAll" | "undo") => {
    setOpenMenu(null);
    void window.hcodeDesktop?.editCommand(command);
  };

  return (
    <header className={`desktop-titlebar${platform === "darwin" ? " is-macos" : ""}`} ref={rootRef}>
      <div className="desktop-titlebar-left">
        <button className="titlebar-icon" type="button" aria-label="显示或隐藏导航" onClick={onToggleThreads}>
          <PanelLeft size={17} />
        </button>
        <button className="titlebar-icon" type="button" aria-label="后退" disabled={!canNavigateBack} onClick={onNavigateBack}>
          <ChevronLeft size={18} />
        </button>
        <button className="titlebar-icon" type="button" aria-label="前进" disabled={!canNavigateForward} onClick={onNavigateForward}>
          <ChevronRight size={18} />
        </button>
        <TitleMenu label="文件" name="file" openMenu={openMenu} setOpenMenu={setOpenMenu}>
          <MenuButton label="新建任务" shortcut="Ctrl+N" onClick={() => run(onNewThread)} />
          <MenuButton label="打开工作区…" shortcut="Ctrl+O" onClick={() => run(onOpenWorkspace)} />
          <MenuDivider />
          <MenuButton label="设置" shortcut="Ctrl+," onClick={() => run(onOpenSettings)} />
          <MenuButton label="退出 HCode" onClick={() => run(() => void window.hcodeDesktop?.quit())} />
        </TitleMenu>
        <TitleMenu label="编辑" name="edit" openMenu={openMenu} setOpenMenu={setOpenMenu}>
          <MenuButton label="撤销" shortcut="Ctrl+Z" onClick={() => edit("undo")} />
          <MenuButton label="重做" shortcut="Ctrl+Y" onClick={() => edit("redo")} />
          <MenuDivider />
          <MenuButton label="剪切" shortcut="Ctrl+X" onClick={() => edit("cut")} />
          <MenuButton label="复制" shortcut="Ctrl+C" onClick={() => edit("copy")} />
          <MenuButton label="粘贴" shortcut="Ctrl+V" onClick={() => edit("paste")} />
          <MenuButton label="全选" shortcut="Ctrl+A" onClick={() => edit("selectAll")} />
        </TitleMenu>
        <TitleMenu label="视图" name="view" openMenu={openMenu} setOpenMenu={setOpenMenu}>
          <MenuButton label="命令面板" shortcut="Ctrl+Shift+P" onClick={() => run(onOpenCommandPalette)} />
          <MenuDivider />
          <MenuButton label="任务列表" onClick={() => run(onToggleThreads)} />
          <MenuButton label="上下文面板" onClick={() => run(onToggleInspector)} />
          <MenuDivider />
          <MenuButton label="对话" shortcut="Ctrl+1" onClick={() => run(() => onSelectView("transcript"))} />
          <MenuButton label="搜索" shortcut="Ctrl+2" onClick={() => run(() => onSelectView("search"))} />
          <MenuButton label="文件" shortcut="Ctrl+3" onClick={() => run(() => onSelectView("files"))} />
          <MenuButton label="文档" shortcut="Ctrl+4" onClick={() => run(() => onSelectView("docs"))} />
          <MenuButton label="拉取请求" onClick={() => run(() => onSelectView("pullRequests"))} />
        </TitleMenu>
        <TitleMenu label="帮助" name="help" openMenu={openMenu} setOpenMenu={setOpenMenu}>
          <MenuButton label="HCode 设置与运行状态" onClick={() => run(onOpenSettings)} />
        </TitleMenu>
      </div>
      <div className="desktop-titlebar-drag" aria-hidden="true">HCode</div>
      <div className="desktop-titlebar-right">
        <button className="titlebar-icon" type="button" aria-label="切换右侧面板" onClick={onToggleInspector}>
          <Sidebar size={16} />
        </button>
        <WindowControls />
      </div>
    </header>
  );
}

function TitleMenu({ children, label, name, openMenu, setOpenMenu }: {
  children: React.ReactNode;
  label: string;
  name: MenuName;
  openMenu: MenuName | null;
  setOpenMenu: (menu: MenuName | null) => void;
}) {
  const open = openMenu === name;
  return (
    <div className="title-menu">
      <button type="button" aria-expanded={open} onClick={() => setOpenMenu(open ? null : name)}>{label}</button>
      {open ? <div className="title-menu-popover" role="menu">{children}</div> : null}
    </div>
  );
}

function MenuButton({ label, onClick, shortcut }: { label: string; onClick: () => void; shortcut?: string }) {
  return <button className="desktop-menu-item" type="button" role="menuitem" onClick={onClick}><span>{label}</span>{shortcut ? <kbd>{shortcut}</kbd> : null}</button>;
}

function MenuDivider() {
  return <div className="desktop-menu-divider" role="separator" />;
}
