import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";

export interface ContextMenuItem {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  divider?: boolean;
  submenu?: ContextMenuItem[];
  onClick?: () => void;
}

interface ContextMenuProps {
  items: ContextMenuItem[];
  position: { x: number; y: number };
  onClose: () => void;
}

type MenuLevel = {
  title: string | null;
  items: ContextMenuItem[];
};

export function ContextMenu({ items, position, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [levels, setLevels] = useState<MenuLevel[]>([{ title: null, items }]);
  const currentLevel = levels[levels.length - 1] ?? { title: null, items };

  useEffect(() => {
    setLevels([{ title: null, items }]);
  }, [items]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) onClose();
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (levels.length > 1) setLevels((current) => current.slice(0, -1));
      else onClose();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [levels.length, onClose]);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const rect = menu.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    let { x, y } = position;
    if (x + rect.width > viewportWidth - 8) x = viewportWidth - rect.width - 8;
    if (y + rect.height > viewportHeight - 8) y = viewportHeight - rect.height - 8;
    menu.style.left = `${Math.max(8, x)}px`;
    menu.style.top = `${Math.max(8, y)}px`;
  }, [currentLevel.items, levels.length, position]);

  return (
    <div className="context-menu context-menu--compact" ref={menuRef} style={{ left: position.x, top: position.y }} role="menu">
      {levels.length > 1 ? (
        <button className="context-menu-back" onClick={() => setLevels((current) => current.slice(0, -1))} type="button">
          <ChevronLeft size={13} />
          <span>{currentLevel.title}</span>
        </button>
      ) : null}
      <div className="context-menu-list">
        {currentLevel.items.map((item) => {
          if (item.divider) return <div key={item.id} className="context-menu-divider" role="separator" />;
          const hasSubmenu = Boolean(item.submenu?.length);
          return (
            <button
              key={item.id}
              className={`context-menu-item${item.danger ? " context-menu-item--danger" : ""}${item.disabled ? " context-menu-item--disabled" : ""}`}
              disabled={item.disabled}
              onClick={() => {
                if (item.disabled) return;
                if (hasSubmenu) {
                  setLevels((current) => [...current, { title: item.label, items: item.submenu ?? [] }]);
                  return;
                }
                item.onClick?.();
                onClose();
              }}
              role="menuitem"
              type="button"
            >
              {item.icon ? <span className="context-menu-icon">{item.icon}</span> : <span className="context-menu-icon" />}
              <span className="context-menu-copy">
                <span className="context-menu-label">{item.label}</span>
                {item.description ? <small>{item.description}</small> : null}
              </span>
              {item.shortcut ? <span className="context-menu-shortcut">{item.shortcut}</span> : null}
              {hasSubmenu ? <ChevronRight className="context-menu-arrow" size={13} /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function useContextMenu() {
  const [menu, setMenu] = useState<{ items: ContextMenuItem[]; position: { x: number; y: number } } | null>(null);

  const showAt = (position: { x: number; y: number }, items: ContextMenuItem[]) => {
    setMenu({ items, position });
  };

  const show = (event: ReactMouseEvent, items: ContextMenuItem[]) => {
    event.preventDefault();
    event.stopPropagation();
    showAt({ x: event.clientX, y: event.clientY }, items);
  };

  const close = () => setMenu(null);
  return { show, showAt, close, menu };
}
