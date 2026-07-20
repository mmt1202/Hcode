import { useMemo, useState } from 'react';
import { useExtensionsCenter } from './useExtensionsCenter';
import { useExtensionOperations } from './useExtensionOperations';
import { ExtensionOperations } from './ExtensionOperations';
import type { ExtensionKind, ExtensionRecord, ExtensionsCenterProps, ExtensionsCenterSection, MemoryEntry, SaveMemoryInput } from './types';
import './extensions-center.css';

const KINDS: Array<{ id: ExtensionsCenterSection; label: string; mark: string }> = [
  { id: 'mcp', label: 'MCP', mark: 'M' }, { id: 'skill', label: 'Skills', mark: 'S' },
  { id: 'plugin', label: 'Plugins', mark: 'P' }, { id: 'memory', label: 'Memory', mark: '∞' },
  { id: 'knowledge', label: 'Knowledge', mark: 'K' }, { id: 'docs', label: 'Docs', mark: 'D' },
  { id: 'access', label: '控制权限', mark: 'A' }, { id: 'audit', label: '审计', mark: 'L' },
];

const isExtensionKind = (section: ExtensionsCenterSection): section is ExtensionKind => ['mcp', 'skill', 'plugin', 'memory'].includes(section);

const STATUS_LABEL: Record<ExtensionRecord['status'], string> = { enabled: '已启用', disabled: '已停用', connecting: '连接中', 'auth-required': '需要登录', error: '异常' };

function EmptyState({ loading, kind }: { loading: boolean; kind: ExtensionsCenterSection }) {
  return <div className="ec-empty"><span>{loading ? '···' : KINDS.find((item) => item.id === kind)?.mark}</span><strong>{loading ? '正在从 Runtime 读取…' : '没有匹配项'}</strong><p>{loading ? '状态会在加载完成后更新' : '更改搜索条件，或通过 Runtime 安装新的扩展。'}</p></div>;
}

function ExtensionCard({ item, selected, busy, onSelect, onToggle }: { item: ExtensionRecord; selected: boolean; busy: boolean; onSelect: () => void; onToggle: () => void }) {
  return <article className={`ec-card ${selected ? 'selected' : ''}`} onClick={onSelect}>
    <div className={`ec-icon ${item.kind}`}>{item.icon ?? item.name.slice(0, 1).toUpperCase()}</div>
    <div className="ec-card-copy"><div><strong>{item.name}</strong>{item.version && <small>v{item.version}</small>}</div><p>{item.description}</p><footer><span className={`ec-status ${item.status}`}>{STATUS_LABEL[item.status]}</span><span>{item.source}</span>{item.capabilities && <span>{item.capabilities.length} 项能力</span>}</footer></div>
    {item.installed && !item.readonly && <button type="button" className={`ec-switch ${item.status === 'enabled' ? 'on' : ''}`} disabled={busy || item.status === 'connecting'} aria-label={`${item.status === 'enabled' ? '停用' : '启用'} ${item.name}`} onClick={(event) => { event.stopPropagation(); onToggle(); }}><span /></button>}
  </article>;
}

function Detail({ item, busy, onToggle, onRetry, onOAuth, onUninstall, onOpenExternal }: { item: ExtensionRecord; busy: boolean; onToggle: () => void; onRetry: () => void; onOAuth: () => void; onUninstall: () => void; onOpenExternal?: (url: string) => void }) {
  return <aside className="ec-detail">
    <div className="ec-detail-hero"><div className={`ec-icon large ${item.kind}`}>{item.icon ?? item.name.slice(0, 1).toUpperCase()}</div><div><h2>{item.name}</h2><p>{item.author ?? item.source}{item.version ? ` · v${item.version}` : ''}</p></div></div>
    <p className="ec-description">{item.description}</p>
    {(item.error || item.status === 'error') && <div className="ec-alert error"><strong>Runtime 报告异常</strong><p>{item.error ?? '扩展未能正常启动。'}</p><button type="button" disabled={busy} onClick={onRetry}>重新连接</button></div>}
    {item.status === 'auth-required' && <div className="ec-alert oauth"><strong>{item.oauthProvider ?? item.name} 授权已失效</strong><p>登录完成后 Runtime 会重新检查连接。</p><button type="button" disabled={busy} onClick={onOAuth}>{busy ? '等待授权…' : '使用 OAuth 登录'}</button></div>}
    {item.capabilities && item.capabilities.length > 0 && <section><h3>提供的能力</h3><div className="ec-capabilities">{item.capabilities.map((capability) => <div key={capability.id}><code>{capability.name}</code>{capability.description && <p>{capability.description}</p>}</div>)}</div></section>}
    {item.metadata && <section><h3>详情</h3><dl>{Object.entries(item.metadata).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>}
    <div className="ec-detail-actions">{item.homepage && <button className="btn btn-ghost btn-sm" type="button" onClick={() => onOpenExternal?.(item.homepage!)}>主页 ↗</button>}{item.installed && !item.readonly && <><button className="btn btn-ghost btn-sm" type="button" disabled={busy} onClick={onToggle}>{item.status === 'enabled' ? '停用' : '启用'}</button><button className="btn btn-sm ec-danger" type="button" disabled={busy} onClick={onUninstall}>卸载</button></>}</div>
  </aside>;
}

function MemoryEditor({ memory, busy, onSave, onDelete }: { memory?: MemoryEntry; busy: boolean; onSave: (input: SaveMemoryInput) => void; onDelete?: () => void }) {
  const [title, setTitle] = useState(memory?.title ?? ''); const [content, setContent] = useState(memory?.content ?? ''); const [scope, setScope] = useState<MemoryEntry['scope']>(memory?.scope ?? 'workspace');
  return <div className="ec-memory-editor"><h2>{memory ? '编辑 Memory' : '新建 Memory'}</h2><label>标题<input className="input" value={title} onChange={(event) => setTitle(event.target.value)} /></label><label>作用域<select className="input" value={scope} onChange={(event) => setScope(event.target.value as MemoryEntry['scope'])}><option value="global">全局</option><option value="workspace">工作区</option><option value="thread">当前任务</option></select></label><label>内容<textarea className="textarea" rows={10} value={content} onChange={(event) => setContent(event.target.value)} placeholder="记录可供 Agent 使用的稳定事实、偏好或项目约束…" /></label><div className="ec-detail-actions"><button className="btn btn-primary btn-sm" disabled={busy || !title.trim() || !content.trim()} onClick={() => onSave({ id: memory?.id, title: title.trim(), content: content.trim(), scope, enabled: memory?.enabled ?? true })}>{busy ? '保存中…' : '保存'}</button>{onDelete && <button className="btn btn-sm ec-danger" disabled={busy} onClick={onDelete}>删除</button>}</div></div>;
}

export default function ExtensionsCenter({ controller, initialKind = 'mcp', initialSection, onClose, onOpenExternal }: ExtensionsCenterProps) {
  const [kind, setKind] = useState<ExtensionsCenterSection>(initialSection ?? initialKind); const [search, setSearch] = useState(''); const [selectedId, setSelectedId] = useState<string | null>(null); const [installing, setInstalling] = useState(false); const [installSource, setInstallSource] = useState(''); const [editingMemory, setEditingMemory] = useState<string | 'new' | null>(null);
  const extensionKind = isExtensionKind(kind) ? kind : undefined;
  const operationsSection = !isExtensionKind(kind);
  const state = useExtensionsCenter(controller, extensionKind, search);
  const operations = useExtensionOperations(controller, operationsSection);
  const selected = useMemo(() => state.items.find((item) => item.id === selectedId), [selectedId, state.items]); const selectedMemory = state.memories.find((memory) => memory.id === editingMemory);
  const chooseKind = (next: ExtensionsCenterSection) => { setKind(next); setSelectedId(null); setEditingMemory(null); setSearch(''); };
  const install = async () => { if (!extensionKind || extensionKind === 'memory' || !installSource.trim()) return; const result = await state.install({ kind: extensionKind, source: installSource.trim() }); if (result) { setInstalling(false); setInstallSource(''); setSelectedId(result.id); } };
  return <section className="extensions-center">
    <header className="ec-topbar"><div><h1>扩展中心</h1><p>连接工具、能力与长期上下文</p></div><div className="ec-top-actions"><button className="btn btn-ghost btn-sm" onClick={() => void (operationsSection ? operations.refresh() : state.refresh())} disabled={operationsSection ? operations.loading : state.loading}>刷新</button>{kind === 'memory' ? <button className="btn btn-primary btn-sm" onClick={() => setEditingMemory('new')}>新建 Memory</button> : extensionKind ? <button className="btn btn-primary btn-sm" onClick={() => setInstalling(true)}>安装</button> : null}{onClose && <button className="btn btn-ghost btn-sm" onClick={onClose}>关闭</button>}</div></header>
    <div className="ec-tabs" role="tablist">{KINDS.map((item) => <button type="button" role="tab" aria-selected={kind === item.id} key={item.id} onClick={() => chooseKind(item.id)}><span>{item.mark}</span>{item.label}</button>)}</div>
    {!operationsSection && <div className="ec-toolbar"><input className="input" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`搜索 ${KINDS.find((item) => item.id === kind)?.label}…`} /><span>{kind === 'memory' ? state.memories.length : state.items.length} 项</span></div>}
    {(operationsSection ? operations.error : state.error) && <div className="ec-global-error"><span>!</span><div><strong>Runtime 操作失败</strong><p>{operationsSection ? operations.error : state.error}</p></div><button onClick={() => void (operationsSection ? operations.refresh() : state.refresh())}>重试</button></div>}
    {operationsSection ? <ExtensionOperations section={kind} operations={operations} onOpenExternal={onOpenExternal} /> : <div className="ec-body"><main className="ec-list">
      {kind === 'memory' ? state.memories.filter((memory) => `${memory.title} ${memory.content}`.toLowerCase().includes(search.toLowerCase())).map((memory) => <article key={memory.id} className={`ec-card memory ${editingMemory === memory.id ? 'selected' : ''}`} onClick={() => setEditingMemory(memory.id)}><div className="ec-icon memory">∞</div><div className="ec-card-copy"><div><strong>{memory.title}</strong><small>{memory.scope}</small></div><p>{memory.content}</p><footer><span>{new Date(memory.updatedAt).toLocaleString()}</span>{memory.source && <span>{memory.source}</span>}</footer></div><button type="button" className={`ec-switch ${memory.enabled ? 'on' : ''}`} disabled={state.busyId === memory.id} onClick={(event) => { event.stopPropagation(); void state.setMemoryEnabled(memory.id, !memory.enabled); }}><span /></button></article>) : state.items.map((item) => <ExtensionCard key={item.id} item={item} selected={selectedId === item.id} busy={state.busyId === item.id} onSelect={() => setSelectedId(item.id)} onToggle={() => void state.setEnabled(item.id, item.status !== 'enabled')} />)}
      {!state.loading && (kind === 'memory' ? state.memories.length === 0 : state.items.length === 0) && <EmptyState loading={false} kind={kind} />}{state.loading && <EmptyState loading kind={kind} />}
    </main>
    {kind === 'memory' ? editingMemory && <MemoryEditor key={editingMemory} memory={selectedMemory} busy={state.busyId === editingMemory || state.busyId === 'new-memory'} onSave={(input) => void state.saveMemory(input)} onDelete={selectedMemory ? () => { void state.deleteMemory(selectedMemory.id); setEditingMemory(null); } : undefined} /> : selected && <Detail item={selected} busy={state.busyId === selected.id} onToggle={() => void state.setEnabled(selected.id, selected.status !== 'enabled')} onRetry={() => void state.retry(selected.id)} onOAuth={() => void state.oauth(selected.id)} onUninstall={() => { void state.uninstall(selected.id); setSelectedId(null); }} onOpenExternal={onOpenExternal} />}
    </div>}
    {installing && extensionKind && extensionKind !== 'memory' && <div className="ec-modal-backdrop" role="presentation" onMouseDown={() => setInstalling(false)}><div className="ec-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}><header><div><h2>安装 {KINDS.find((item) => item.id === kind)?.label}</h2><p>URL、本地路径或 Runtime 支持的包标识</p></div><button onClick={() => setInstalling(false)}>×</button></header><input className="input" autoFocus value={installSource} onChange={(event) => setInstallSource(event.target.value)} placeholder={kind === 'mcp' ? 'https://… / mcp.json / server id' : 'https://… / 本地路径 / 包标识'} /><div className="ec-detail-actions"><button className="btn btn-ghost btn-sm" onClick={() => setInstalling(false)}>取消</button><button className="btn btn-primary btn-sm" disabled={state.busyId === 'install' || !installSource.trim()} onClick={() => void install()}>{state.busyId === 'install' ? '安装中…' : '交给 Runtime 安装'}</button></div></div></div>}
  </section>;
}
