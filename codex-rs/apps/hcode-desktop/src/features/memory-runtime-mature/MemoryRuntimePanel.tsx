import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { MemoryRuntimeController, sanitizeMemoryText } from './controller';
import type {
  MemoryConfirmation,
  MemoryDraft,
  MemoryEntry,
  MemoryPreparedExport,
  MemoryRuntimePanelProps,
  MemoryScope,
  MemorySearchSnapshot,
} from './types';
import './memory-runtime.css';

const EMPTY: MemorySearchSnapshot = {
  availability: 'ready',
  entries: [],
  capacity: { observed: 0, limit: 200, exact: true, reason: null },
};
const SOURCE_LABEL = { explicitUser: '用户显式保存', imported: '安全导入' } as const;

export function MemoryRuntimePanel({
  request,
  workspaceRoot,
  projectId,
  initialScope = projectId ? 'project' : 'workspace',
  className,
  onClose,
  onExport,
}: MemoryRuntimePanelProps) {
  const controller = useMemo(() => new MemoryRuntimeController(request), [request]);
  const [scopeKind, setScopeKind] = useState<'workspace' | 'project'>(initialScope);
  const [query, setQuery] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [snapshot, setSnapshot] = useState(EMPTY);
  const [selected, setSelected] = useState<MemoryEntry | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmation, setConfirmation] = useState<MemoryConfirmation | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'notice'; text: string } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const scope = useMemo<MemoryScope>(() => {
    if (scopeKind === 'project' && projectId) {
      return { kind: 'project', workspaceRoot, projectId };
    }
    return { kind: 'workspace', workspaceRoot };
  }, [projectId, scopeKind, workspaceRoot]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const [visible, capacity] = await Promise.all([
        controller.search(scope, query, includeArchived),
        query || !includeArchived ? controller.search(scope, '', true) : Promise.resolve(null),
      ]);
      const next = capacity ? { ...visible, capacity: capacity.capacity } : visible;
      setSnapshot(next);
      setSelected((current) => next.entries.find((entry) => entry.id === current?.id) ?? null);
    } catch (error) {
      setSnapshot(EMPTY);
      setMessage({ kind: 'error', text: messageFrom(error) });
    } finally {
      setLoading(false);
    }
  }, [controller, includeArchived, query, scope]);

  useEffect(() => {
    if (!projectId && scopeKind === 'project') setScopeKind('workspace');
  }, [projectId, scopeKind]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 180);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  useEffect(() => {
    const handleGlobalKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing = target?.matches('input, textarea, select, [contenteditable="true"]');
      if (event.key === '/' && !editing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key.toLowerCase() === 'n' && !editing && !confirmation) {
        event.preventDefault();
        setCreating(true);
      }
      if (event.key === 'Escape') {
        if (confirmation) setConfirmation(null);
        else if (creating) setCreating(false);
        else onClose?.();
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [confirmation, creating, onClose]);

  const select = async (entry: MemoryEntry) => {
    setSelected(entry);
    try {
      setSelected(await controller.get(scope, entry.id));
    } catch (error) {
      setMessage({ kind: 'error', text: messageFrom(error) });
    }
  };

  const save = async (draft: MemoryDraft) => {
    setBusy(true);
    try {
      const entry = await controller.save(scope, draft);
      setCreating(false);
      setSelected(entry);
      setMessage({ kind: 'notice', text: 'Memory 已由你的显式操作保存。' });
      await refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: messageFrom(error) });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!confirmation) return;
    setBusy(true);
    try {
      if (confirmation.kind === 'archive') {
        await controller.archive(scope, confirmation.entry.id);
        setMessage({ kind: 'notice', text: 'Memory 已归档。' });
      } else if (confirmation.kind === 'delete') {
        await controller.delete(scope, confirmation.entry.id);
        setSelected(null);
        setMessage({ kind: 'notice', text: 'Memory 已永久删除。' });
      } else if (confirmation.kind === 'import') {
        const imported = await controller.commitImport(scope, confirmation.preview);
        setMessage({ kind: 'notice', text: `已安全导入 ${imported.length} 条 Memory。` });
      } else {
        const prepared = await controller.prepareExport(scope, confirmation.includeArchived);
        await emitExport(prepared, onExport);
        setMessage({
          kind: 'notice',
          text: `安全导出已准备${prepared.redactionCount ? `，二次脱敏 ${prepared.redactionCount} 条` : ''}。`,
        });
      }
      setConfirmation(null);
      await refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: messageFrom(error) });
    } finally {
      setBusy(false);
    }
  };

  const previewImport = async (file: File) => {
    try {
      const preview = controller.previewImport(scope, await file.text());
      setConfirmation({ kind: 'import', preview });
    } catch (error) {
      setMessage({ kind: 'error', text: messageFrom(error) });
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  return (
    <section className={`memory-runtime ${className ?? ''}`} aria-label="Memory Runtime 管理中心">
      <header className="memory-runtime__masthead">
        <div>
          <p>MEMORY / EXPLICIT ARCHIVE</p>
          <h2>上下文档案室</h2>
          <span>只保存你明确提交的条目；不会采集对话、附件或项目文件。</span>
        </div>
        <div className="memory-runtime__header-actions">
          <button type="button" onClick={() => void refresh()} disabled={loading}>{loading ? '同步中…' : '刷新'}</button>
          {onClose ? <button type="button" onClick={onClose} aria-label="关闭 Memory Runtime">关闭</button> : null}
        </div>
      </header>

      <div className="memory-runtime__safety" role="note">
        <strong>显式保存边界</strong>
        <span>Runtime 不会自动把当前对话或文件内容写入 Memory。敏感字段会在请求前与展示前再次脱敏。</span>
      </div>

      {message ? <div className={`memory-runtime__message is-${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}><span>{message.text}</span><button type="button" onClick={() => setMessage(null)} aria-label="关闭消息">×</button></div> : null}

      <div className="memory-runtime__toolbar">
        <div className="memory-runtime__scope" aria-label="Memory scope">
          <button type="button" aria-pressed={scopeKind === 'workspace'} onClick={() => { setScopeKind('workspace'); setSelected(null); }}>工作目录</button>
          <button type="button" aria-pressed={scopeKind === 'project'} disabled={!projectId} title={!projectId ? 'unavailable: 未提供 projectId' : undefined} onClick={() => { setScopeKind('project'); setSelected(null); }}>项目</button>
        </div>
        <label className="memory-runtime__search">
          <span>⌕</span>
          <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、内容、标签  /" aria-label="搜索 Memory" />
        </label>
        <label className="memory-runtime__archive-toggle"><input type="checkbox" checked={includeArchived} onChange={(event) => setIncludeArchived(event.target.checked)} />含归档</label>
        <input ref={importRef} hidden type="file" accept="application/json,.json" onChange={(event) => event.target.files?.[0] && void previewImport(event.target.files[0])} />
        <button type="button" onClick={() => importRef.current?.click()}>安全导入</button>
        <button type="button" onClick={() => setConfirmation({ kind: 'export', includeArchived })}>安全导出</button>
        <button className="is-primary" type="button" onClick={() => setCreating(true)}>新建 <kbd>N</kbd></button>
      </div>

      <div className="memory-runtime__capacity" aria-label="容量状态">
        <div><span>当前 scope 观测量</span><strong>{snapshot.capacity.observed}<small> / {snapshot.capacity.limit}</small></strong></div>
        <div className="memory-runtime__meter"><i style={{ width: `${Math.min(100, snapshot.capacity.observed / snapshot.capacity.limit * 100)}%` }} /></div>
        <p>{snapshot.capacity.exact ? '当前查询结果未触及 API 截断边界。' : snapshot.capacity.reason}</p>
      </div>

      <div className="memory-runtime__layout">
        <MemoryList entries={snapshot.entries} selectedId={selected?.id ?? null} loading={loading} onSelect={select} />
        {creating ? <MemoryComposer scope={scope} busy={busy} onSave={save} onCancel={() => setCreating(false)} />
          : selected ? <MemoryDetail entry={selected} onArchive={() => setConfirmation({ kind: 'archive', entry: selected })} onDelete={() => setConfirmation({ kind: 'delete', entry: selected })} />
            : <div className="memory-runtime__empty-detail"><span>⌁</span><h3>选择一份档案</h3><p>查看来源、scope 与时间；或按 N 显式创建。</p></div>}
      </div>

      {confirmation ? <ConfirmationDialog confirmation={confirmation} busy={busy} onCancel={() => setConfirmation(null)} onConfirm={() => void confirm()} /> : null}
    </section>
  );
}

function MemoryList({ entries, selectedId, loading, onSelect }: { entries: MemoryEntry[]; selectedId: string | null; loading: boolean; onSelect: (entry: MemoryEntry) => void }) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || entries.length === 0) return;
    event.preventDefault();
    const current = entries.findIndex((entry) => entry.id === selectedId);
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    onSelect(entries[(current + delta + entries.length) % entries.length]);
  };
  return <div className="memory-runtime__list" role="listbox" tabIndex={0} aria-label="Memory 条目" onKeyDown={onKeyDown}>
    <header><strong>{entries.length}</strong><span>份可见档案</span>{loading ? <i /> : null}</header>
    {entries.length === 0 && !loading ? <div className="memory-runtime__empty"><span>空</span><p>此 scope 暂无匹配 Memory。</p></div> : null}
    {entries.map((entry) => <button type="button" role="option" aria-selected={entry.id === selectedId} key={entry.id} onClick={() => onSelect(entry)}>
      <span className="memory-runtime__source">{SOURCE_LABEL[entry.source] ?? '未知来源'}</span>
      <strong>{entry.title || '无标题'}</strong><p>{entry.content}</p>
      <footer><time>{formatTime(entry.updatedAt)}</time><span>{entry.archivedAt ? '已归档' : entry.scope.kind === 'project' ? '项目' : '工作目录'}</span></footer>
    </button>)}
  </div>;
}

function MemoryComposer({ scope, busy, onSave, onCancel }: { scope: MemoryScope; busy: boolean; onSave: (draft: MemoryDraft) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(''); const [content, setContent] = useState(''); const [tags, setTags] = useState('');
  const submit = (event: FormEvent) => { event.preventDefault(); void onSave({ title, content, tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean) }); };
  return <form className="memory-runtime__composer" onSubmit={submit}>
    <header><div><p>EXPLICIT WRITE</p><h3>新建 Memory</h3></div><span>{scope.kind === 'project' ? '项目 scope' : '工作目录 scope'}</span></header>
    <label>标题<input autoFocus required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <label>内容<textarea required maxLength={4096} rows={9} value={content} onChange={(event) => setContent(event.target.value)} /></label>
    <label>标签<input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="逗号分隔，最多 16 个" /></label>
    <div className="memory-runtime__preview"><strong>提交前安全预览</strong><p>{sanitizeMemoryText(content) || '尚未输入内容'}</p></div>
    <p className="memory-runtime__consent">点击“显式保存”才会调用 <code>hcodeMemory/save</code>。当前对话与文件不会被附加。</p>
    <footer><button type="button" onClick={onCancel}>取消</button><button className="is-primary" type="submit" disabled={busy}>{busy ? '保存中…' : '显式保存'}</button></footer>
  </form>;
}

function MemoryDetail({ entry, onArchive, onDelete }: { entry: MemoryEntry; onArchive: () => void; onDelete: () => void }) {
  return <article className="memory-runtime__detail">
    <header><div><p>{entry.scope.kind.toUpperCase()} / {entry.id}</p><h3>{entry.title}</h3></div><span className={entry.archivedAt ? 'is-archived' : ''}>{entry.archivedAt ? '已归档' : '有效'}</span></header>
    <div className="memory-runtime__content">{entry.content}</div>
    <div className="memory-runtime__tags">{entry.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
    <dl><div><dt>来源</dt><dd>{SOURCE_LABEL[entry.source]}</dd></div><div><dt>创建</dt><dd>{formatTime(entry.createdAt)}</dd></div><div><dt>更新</dt><dd>{formatTime(entry.updatedAt)}</dd></div><div><dt>scope</dt><dd>{entry.scope.kind === 'project' ? entry.scope.projectId : entry.scope.workspaceRoot}</dd></div></dl>
    <footer><button type="button" onClick={onArchive} disabled={Boolean(entry.archivedAt)}>归档</button><button className="is-danger" type="button" onClick={onDelete}>删除</button></footer>
  </article>;
}

function ConfirmationDialog({ confirmation, busy, onCancel, onConfirm }: { confirmation: MemoryConfirmation; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const copy = confirmationCopy(confirmation);
  return <div className="memory-runtime__backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
    <section className="memory-runtime__dialog" role="alertdialog" aria-modal="true" aria-labelledby="memory-confirm-title">
      <p>SECOND CHECK</p><h3 id="memory-confirm-title">{copy.title}</h3><span>{copy.body}</span>
      {confirmation.kind === 'import' ? <dl><div><dt>条目</dt><dd>{confirmation.preview.entryCount}</dd></div><div><dt>脱敏</dt><dd>{confirmation.preview.redactionCount}</dd></div><div><dt>指纹</dt><dd><code>{confirmation.preview.fingerprint}</code></dd></div></dl> : null}
      <footer><button type="button" autoFocus onClick={onCancel}>取消</button><button className={confirmation.kind === 'delete' ? 'is-danger' : 'is-primary'} type="button" disabled={busy} onClick={onConfirm}>{busy ? '处理中…' : '确认执行'}</button></footer>
    </section>
  </div>;
}

function confirmationCopy(confirmation: MemoryConfirmation) {
  if (confirmation.kind === 'delete') return { title: '永久删除这份 Memory？', body: `“${confirmation.entry.title}”将从当前 scope 删除，此操作不可撤销。` };
  if (confirmation.kind === 'archive') return { title: '归档这份 Memory？', body: `“${confirmation.entry.title}”将从默认搜索结果隐藏。` };
  if (confirmation.kind === 'import') return { title: '提交安全导入？', body: '已完成格式、scope 与敏感字段预检；确认后才会写入 Runtime。' };
  return { title: '生成安全导出？', body: `将${confirmation.includeArchived ? '包含' : '不包含'}归档条目，并在下载前再次脱敏。` };
}

async function emitExport(prepared: MemoryPreparedExport, callback?: MemoryRuntimePanelProps['onExport']) {
  if (callback) { await callback(prepared); return; }
  const url = URL.createObjectURL(new Blob([prepared.json], { type: 'application/json' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = prepared.filename; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function formatTime(seconds: number) {
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? '时间不可用' : new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function messageFrom(error: unknown) { return sanitizeMemoryText(error instanceof Error ? error.message : String(error)); }
