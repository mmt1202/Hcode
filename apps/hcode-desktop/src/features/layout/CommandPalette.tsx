import { Command, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export interface CommandPaletteAction {
  description: string;
  id: string;
  keywords?: string[];
  label: string;
  run(): void;
  shortcut?: string;
}

export function CommandPalette({ actions, onClose, open }: {
  actions: CommandPaletteAction[];
  onClose(): void;
  open: boolean;
}) {
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const visibleActions = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("zh-CN");
    if (!normalized) return actions;
    return actions.filter((action) => [action.label, action.description, ...(action.keywords ?? [])]
      .join(" ")
      .toLocaleLowerCase("zh-CN")
      .includes(normalized));
  }, [actions, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setHighlighted(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => setHighlighted(0), [query]);

  if (!open) return null;
  const run = (action: CommandPaletteAction | undefined) => {
    if (!action) return;
    onClose();
    action.run();
  };

  return (
    <div className="command-palette-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="command-palette" role="dialog" aria-modal="true" aria-label="命令面板">
        <header>
          <Search size={17} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onClose();
              else if (event.key === "ArrowDown") { event.preventDefault(); setHighlighted((value) => visibleActions.length ? (value + 1) % visibleActions.length : 0); }
              else if (event.key === "ArrowUp") { event.preventDefault(); setHighlighted((value) => visibleActions.length ? (value - 1 + visibleActions.length) % visibleActions.length : 0); }
              else if (event.key === "Enter") { event.preventDefault(); run(visibleActions[highlighted]); }
            }}
            placeholder="搜索命令、视图或 HarmonyOS 操作"
          />
          <button type="button" aria-label="关闭命令面板" onClick={onClose}><X size={16} /></button>
        </header>
        <div className="command-palette-results" role="listbox">
          {visibleActions.map((action, index) => (
            <button
              key={action.id}
              type="button"
              aria-selected={index === highlighted}
              role="option"
              onMouseEnter={() => setHighlighted(index)}
              onClick={() => run(action)}
            >
              <Command size={16} />
              <span><strong>{action.label}</strong><small>{action.description}</small></span>
              {action.shortcut ? <kbd>{action.shortcut}</kbd> : null}
            </button>
          ))}
          {visibleActions.length === 0 ? <p>没有匹配的命令</p> : null}
        </div>
      </section>
    </div>
  );
}
