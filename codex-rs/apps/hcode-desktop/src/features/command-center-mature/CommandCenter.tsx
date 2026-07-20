import { useEffect, useMemo, useRef, useState } from 'react';
import { CommandResultRow } from './CommandResultRow';
import type { CommandCenterItem, CommandCenterProps, CommandCenterSnapshot, CommandCategory } from './types';
import './command-center.css';

const categoryLabels: Record<CommandCategory, string> = {
  command: '命令', project: '最近项目', task: '最近任务', file: '文件', skill: 'Skills', extension: 'MCP 与 Plugins', setting: '设置', harmony: 'HarmonyOS',
};

const emptySnapshot: CommandCenterSnapshot = {
  sections: [],
  capabilities: Object.fromEntries(['command', 'project', 'task', 'file', 'skill', 'extension', 'setting', 'harmony'].map((key) => [key, { available: false, reason: '当前 Runtime 不支持此能力' }])) as CommandCenterSnapshot['capabilities'],
};

export default function CommandCenter({ open, controller, context = {}, initialQuery = '', onOpenChange }: CommandCenterProps) {
  const [query, setQuery] = useState(initialQuery);
  const [snapshot, setSnapshot] = useState<CommandCenterSnapshot>(emptySnapshot);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [executingId, setExecutingId] = useState<string>();
  const [error, setError] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setActiveIndex(0);
    setError(undefined);
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [initialQuery, open]);

  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    const debounce = window.setTimeout(async () => {
      setLoading(true);
      setError(undefined);
      try {
        const next = query.trim()
          ? await controller.search(query.trim(), context, abort.signal)
          : await controller.load(context, abort.signal);
        if (!abort.signal.aborted) { setSnapshot(next); setActiveIndex(0); }
      } catch (reason) {
        if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason));
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
    }, query.trim() ? 110 : 0);
    return () => { window.clearTimeout(debounce); abort.abort(); };
  }, [context.projectId, context.taskId, context.workspaceRoot, controller, open, query]);

  const visibleSections = useMemo(() => snapshot.sections
    .map((section) => ({ ...section, items: section.items.filter(Boolean) }))
    .filter((section) => section.items.length > 0), [snapshot.sections]);
  const items = useMemo(() => visibleSections.flatMap((section) => section.items), [visibleSections]);

  useEffect(() => {
    document.getElementById(`command-center-result-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const execute = async (item: CommandCenterItem) => {
    if (item.disabled || item.unavailableReason || executingId) return;
    setExecutingId(item.id);
    setError(undefined);
    try { await controller.execute(item, context); onOpenChange(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setExecutingId(undefined); }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); onOpenChange(false); return; }
    if (!items.length) return;
    if (event.key === 'ArrowDown' || (event.ctrlKey && event.key === 'n')) { event.preventDefault(); setActiveIndex((index) => (index + 1) % items.length); }
    else if (event.key === 'ArrowUp' || (event.ctrlKey && event.key === 'p')) { event.preventDefault(); setActiveIndex((index) => (index - 1 + items.length) % items.length); }
    else if (event.key === 'Enter') { event.preventDefault(); void execute(items[activeIndex]); }
  };

  if (!open) return null;
  let itemOffset = 0;
  const unavailable = Object.entries(snapshot.capabilities).filter(([, value]) => !value.available);

  return <div className="command-center-backdrop" onMouseDown={() => onOpenChange(false)}>
    <div ref={panelRef} className="command-center" role="dialog" aria-modal="true" aria-label="全局搜索与命令" onMouseDown={(event) => event.stopPropagation()} onKeyDown={handleKeyDown}>
      <div className="command-search-field">
        <span className="command-search-symbol" aria-hidden="true">⌕</span>
        <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} role="combobox" aria-expanded="true" aria-controls="command-center-results" aria-activedescendant={items.length ? `command-center-result-${activeIndex}` : undefined} placeholder="搜索项目、任务、文件，或输入命令…" />
        {loading ? <span className="command-spinner" /> : query && <button type="button" className="command-clear" onClick={() => setQuery('')} aria-label="清空搜索">×</button>}
        <kbd className="command-escape">ESC</kbd>
      </div>
      {error && <div className="command-error"><strong>Runtime 请求失败</strong><span>{error}</span></div>}
      <div id="command-center-results" className="command-results" role="listbox">
        {visibleSections.map((section) => {
          const start = itemOffset; itemOffset += section.items.length;
          return <section className="command-section" key={section.category}>
            <header><span>{section.label ?? categoryLabels[section.category]}</span><small>{section.items.length}</small></header>
            {section.items.map((item, localIndex) => {
              const index = start + localIndex;
              return <CommandResultRow key={`${section.category}:${item.id}`} item={item} index={index} active={index === activeIndex} onHover={() => setActiveIndex(index)} onSelect={() => void execute(item)} />;
            })}
          </section>;
        })}
        {!loading && !items.length && <div className="command-empty">
          <span>⌁</span><strong>{query ? '没有找到匹配结果' : '暂无可用命令'}</strong>
          <p>{query ? '尝试搜索文件名、任务标题、Skill 或 HarmonyOS 动作。' : '当前 Runtime 尚未提供可展示的命令或最近记录。'}</p>
        </div>}
      </div>
      <footer className="command-footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>↵</kbd> 执行</span><span><kbd>Esc</kbd> 关闭</span>
        {executingId && <em><i className="command-spinner" /> 正在执行</em>}
        {!executingId && unavailable.length > 0 && <em title={unavailable.map(([key, value]) => `${categoryLabels[key as CommandCategory]}：${value.reason ?? '不可用'}`).join('\n')}>{unavailable.length} 类能力待 Runtime 接入</em>}
      </footer>
    </div>
  </div>;
}

