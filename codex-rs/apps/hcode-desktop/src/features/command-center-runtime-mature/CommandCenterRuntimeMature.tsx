import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { commandUnavailable, eventMatchesShortcut, findShortcutConflicts } from './controller';
import { useCommandCenterRuntime } from './useCommandCenterRuntime';
import type { CommandCenterRuntimeMatureProps, RuntimeCommand, RuntimeMenu } from './types';
import './command-center-runtime-mature.css';
import './accessibility.css';

const menuLabels: Record<RuntimeMenu, string> = { file: '文件', edit: '编辑', view: '视图', help: '帮助' };

export function CommandCenterRuntimeMature({ controller, context: contextProp, className, onOpenChange, initialOpen = false }: CommandCenterRuntimeMatureProps) {
  const context = useMemo(() => contextProp ?? {}, [contextProp?.activeElement, contextProp?.approvalId, contextProp?.projectCwd, contextProp?.terminalId, contextProp?.threadId]);
  const model = useCommandCenterRuntime(controller, context);
  const [open, setOpen] = useState(initialOpen);
  const [query, setQuery] = useState('');
  const [activeMenu, setActiveMenu] = useState<RuntimeMenu>();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const commands = model.snapshot?.commands ?? [];
  const conflicts = useMemo(() => findShortcutConflicts(commands), [commands]);
  const conflictingIds = useMemo(() => new Set([...conflicts.values()].flat()), [conflicts]);
  const results = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return commands;
    return commands.filter((command) => `${command.title} ${command.description ?? ''} ${command.scope} ${(command.keywords ?? []).join(' ')}`.toLocaleLowerCase().includes(needle));
  }, [commands, query]);

  const setVisible = useCallback((visible: boolean) => {
    setOpen(visible);
    onOpenChange?.(visible);
    if (visible) requestAnimationFrame(() => inputRef.current?.focus());
    else setActiveMenu(undefined);
  }, [onOpenChange]);
  const execute = useCallback(async (command: RuntimeCommand) => {
    if (await model.execute(command.id)) setVisible(false);
  }, [model, setVisible]);

  useEffect(() => setSelectedIndex(0), [query, open]);
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'k') {
        event.preventDefault();
        setVisible(!open);
        return;
      }
      if (open) {
        if (event.key === 'Escape') { event.preventDefault(); setVisible(false); }
        return;
      }
      const matches = commands.filter((command) => !commandUnavailable(command) && eventMatchesShortcut(event, command.shortcut));
      if (!matches.length) return;
      event.preventDefault();
      if (matches.length > 1) model.setError({ title: '快捷键冲突', message: `“${matches[0].shortcut}”被 ${matches.length} 个命令注册，未执行任何 handler。` });
      else void execute(matches[0]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commands, execute, model, open, setVisible]);

  const navigate = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setSelectedIndex((value) => Math.min(value + 1, Math.max(0, results.length - 1))); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setSelectedIndex((value) => Math.max(0, value - 1)); }
    else if (event.key === 'Home') { event.preventDefault(); setSelectedIndex(0); }
    else if (event.key === 'End') { event.preventDefault(); setSelectedIndex(Math.max(0, results.length - 1)); }
    else if (event.key === 'Enter') { event.preventDefault(); const command = results[selectedIndex]; if (command) void execute(command); }
  };
  const menuCommands = (menu: RuntimeMenu) => (model.snapshot?.menus[menu] ?? []).map((id) => commands.find((command) => command.id === id)).filter((command): command is RuntimeCommand => Boolean(command));

  return <section className={['ccrm-root', className].filter(Boolean).join(' ')} aria-label="Runtime 命令中心">
    <nav className="ccrm-menubar" aria-label="应用菜单" role="menubar">
      {(Object.keys(menuLabels) as RuntimeMenu[]).map((menu) => <div key={menu}>
        <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={activeMenu === menu} onClick={() => setActiveMenu((current) => current === menu ? undefined : menu)}>{menuLabels[menu]}</button>
        {activeMenu === menu ? <div className="ccrm-menu" role="menu" aria-label={`${menuLabels[menu]}菜单`}>{menuCommands(menu).length ? menuCommands(menu).map((command) => <CommandButton key={command.id} role="menuitem" command={command} conflict={conflictingIds.has(command.id)} busy={model.busy === command.id} onExecute={() => void execute(command)}/>) : <span role="status">Runtime 未注册此菜单动作。</span>}</div> : null}
      </div>)}
      <button className="ccrm-palette-toggle" type="button" onClick={() => setVisible(true)}>命令 <kbd>Ctrl/⌘ K</kbd></button>
    </nav>
    {model.error ? <div className="ccrm-error" role="alert"><strong>{model.error.title}</strong><span>{model.error.message}</span><button type="button" aria-label="关闭错误" onClick={() => model.setError(undefined)}>×</button></div> : null}
    {open ? <div className="ccrm-backdrop" role="presentation" onMouseDown={() => setVisible(false)}><div className="ccrm-dialog" role="dialog" aria-modal="true" aria-labelledby="ccrm-title" onMouseDown={(event) => event.stopPropagation()}>
      <h2 id="ccrm-title" className="ccrm-visually-hidden">Runtime 命令中心</h2>
      <input ref={inputRef} role="combobox" aria-autocomplete="list" aria-controls="ccrm-results" aria-expanded="true" aria-activedescendant={results[selectedIndex] ? `ccrm-command-${results[selectedIndex].id}` : undefined} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={navigate} placeholder="搜索项目、任务、终端、审批、设置或扩展命令"/>
      <div id="ccrm-results" className="ccrm-results" role="listbox" aria-label="命令搜索结果">{results.length ? results.map((command, index) => <CommandButton key={command.id} id={`ccrm-command-${command.id}`} command={command} selected={index === selectedIndex} conflict={conflictingIds.has(command.id)} busy={model.busy === command.id} onExecute={() => void execute(command)}/>) : <p role="status">没有匹配的 Runtime 命令。</p>}</div>
      <footer><span>↑↓/Home/End 导航 · Enter 执行 · Esc 关闭</span><span>{conflicts.size ? `${conflicts.size} 个快捷键冲突` : model.snapshot?.refreshedAt ? `Runtime ${new Date(model.snapshot.refreshedAt).toLocaleTimeString()}` : '等待 Runtime'}</span></footer>
    </div></div> : null}
  </section>;
}

function CommandButton({ command, busy, selected, conflict, id, role = 'option', onExecute }: { command: RuntimeCommand; busy: boolean; selected?: boolean; conflict?: boolean; id?: string; role?: 'option' | 'menuitem'; onExecute: () => void }) {
  const reason = commandUnavailable(command);
  const detail = reason ?? (conflict ? `快捷键冲突；仍可点击执行 · ${command.description ?? command.scope}` : command.description ?? command.scope);
  return <button id={id} className="ccrm-command" type="button" role={role} aria-selected={role === 'option' ? selected : undefined} aria-disabled={Boolean(reason) || busy} data-selected={selected || undefined} title={reason} disabled={Boolean(reason) || busy} onClick={onExecute}><span><strong>{command.title}</strong><small>{detail}</small></span>{command.shortcut ? <kbd>{command.shortcut}</kbd> : null}</button>;
}
