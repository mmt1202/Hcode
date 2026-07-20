import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { McpServerDetail } from './McpServerDetail';
import { McpServerForm } from './McpServerForm';
import type { McpCenterCapabilities, McpCenterController, McpCenterProps, McpCenterSnapshot, McpConnectionStatus, McpOAuthAuthorization, McpServerDraft, McpServerRecord } from './types';
import './mcp-center.css';

const statusText: Record<McpConnectionStatus, string> = { connected: '已连接', connecting: '连接中', disconnected: '未连接', disabled: '已停用', authRequired: '需要授权', error: '连接异常' };
const unavailable = { available: false, reason: '当前 Runtime 未提供此能力' };
const emptyCapabilities: McpCenterCapabilities = { list: unavailable, create: unavailable, update: unavailable, remove: unavailable, toggle: unavailable, reconnect: unavailable, oauthStart: unavailable, oauthCallback: unavailable };

const normalizeSnapshot = (controller: McpCenterController, snapshot: McpCenterSnapshot): McpCenterSnapshot => {
  const capabilities = { ...emptyCapabilities, ...snapshot.capabilities };
  if (!controller.create) capabilities.create = { available: false, reason: '当前 Runtime 未提供 MCP 创建 API' };
  if (!controller.update) capabilities.update = { available: false, reason: '当前 Runtime 未提供 MCP 更新 API' };
  if (!controller.remove) capabilities.remove = { available: false, reason: '当前 Runtime 未提供 MCP 删除 API' };
  if (!controller.setEnabled) capabilities.toggle = { available: false, reason: '当前 Runtime 未提供 MCP 启停 API' };
  if (!controller.reconnect) capabilities.reconnect = { available: false, reason: '当前 Runtime 未提供 MCP 重连 API' };
  if (!controller.startOAuth) capabilities.oauthStart = { available: false, reason: '当前 Runtime 未提供 MCP OAuth 启动 API' };
  if (!controller.completeOAuth) capabilities.oauthCallback = { available: false, reason: '当前 Runtime 未提供 MCP OAuth 回调 API' };
  return { ...snapshot, servers: snapshot.servers ?? [], capabilities };
};

export default function McpCenter({ controller, oauthCallback, onOpenExternal, onClose }: McpCenterProps) {
  const [snapshot, setSnapshot] = useState<McpCenterSnapshot>({ servers: [], capabilities: emptyCapabilities });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<McpConnectionStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>();
  const [editing, setEditing] = useState<McpServerRecord | 'new'>();
  const [busyId, setBusyId] = useState<string>();
  const [confirming, setConfirming] = useState<McpServerRecord>();
  const [authorization, setAuthorization] = useState<McpOAuthAuthorization>();
  const [oauthNotice, setOAuthNotice] = useState<string>();
  const handledCallback = useRef<string>();

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError(undefined);
    try { const next = normalizeSnapshot(controller, await controller.load(signal)); if (!signal?.aborted) { setSnapshot(next); setSelectedId((current) => current && next.servers.some((item) => item.id === current) ? current : next.servers[0]?.id); } }
    catch (reason) { if (!signal?.aborted) setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [controller]);
  useEffect(() => { const abort = new AbortController(); void load(abort.signal); return () => abort.abort(); }, [load]);

  const filtered = useMemo(() => snapshot.servers.filter((server) => {
    const query = search.trim().toLowerCase();
    return (status === 'all' || server.status === status) && (!query || `${server.name} ${server.description ?? ''} ${server.tools.map((tool) => tool.name).join(' ')}`.toLowerCase().includes(query));
  }), [search, snapshot.servers, status]);
  const selected = snapshot.servers.find((server) => server.id === selectedId);
  const invoke = useCallback(async (id: string, action: () => Promise<unknown>) => { setBusyId(id); setError(undefined); try { await action(); await load(); } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); } finally { setBusyId(undefined); } }, [load]);
  const startOAuth = async (server: McpServerRecord) => {
    if (!controller.startOAuth || !snapshot.capabilities.oauthStart.available) return;
    setBusyId(server.id); setError(undefined); setOAuthNotice(undefined);
    try {
      const next = await controller.startOAuth(server.id);
      setAuthorization(next); setSelectedId(server.id);
      if (onOpenExternal) onOpenExternal(next.authorizationUrl);
      else setOAuthNotice('授权会话已创建。当前宿主未提供外部链接打开能力，请使用“打开授权页”。');
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusyId(undefined); }
  };

  useEffect(() => {
    if (!oauthCallback || loading) return;
    const key = JSON.stringify(oauthCallback);
    if (handledCallback.current === key) return;
    if (!controller.completeOAuth || !snapshot.capabilities.oauthCallback.available) {
      handledCallback.current = key;
      setOAuthNotice(snapshot.capabilities.oauthCallback.reason ?? 'OAuth 回调已到达，但当前 Runtime 的回调完成 API Unavailable');
      return;
    }
    handledCallback.current = key;
    setOAuthNotice(oauthCallback.error ? `OAuth 返回错误：${oauthCallback.errorDescription ?? oauthCallback.error}` : '正在完成 OAuth 回调…');
    void invoke(oauthCallback.serverId, async () => {
      await controller.completeOAuth!(oauthCallback);
      setAuthorization((current) => current?.serverId === oauthCallback.serverId ? undefined : current);
      setOAuthNotice(oauthCallback.error ? `OAuth 授权失败：${oauthCallback.errorDescription ?? oauthCallback.error}` : 'OAuth 授权已完成');
      setSelectedId(oauthCallback.serverId);
    });
  }, [controller, invoke, loading, oauthCallback, snapshot.capabilities.oauthCallback]);
  const save = async (draft: McpServerDraft) => {
    const action = editing === 'new' ? controller.create?.(draft) : editing ? controller.update?.(editing.id, draft) : undefined;
    if (!action) return; setBusyId('form'); try { const saved = await action; setEditing(undefined); await load(); setSelectedId(saved.id); } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); } finally { setBusyId(undefined); }
  };

  return <section className="mcp-center-mature">
    <header className="mcp-center-header"><div><span className="mcp-eyebrow">MODEL CONTEXT PROTOCOL</span><h1>MCP 管理中心</h1><p>管理 Agent 可访问的外部工具、资源和授权连接。</p></div><div><button className="mcp-button subtle" disabled={loading} onClick={() => void load()}>{loading ? '同步中…' : '刷新'}</button><button className="mcp-button primary" disabled={!snapshot.capabilities.create.available} title={snapshot.capabilities.create.reason} onClick={() => setEditing('new')}>添加 Server</button>{onClose && <button className="mcp-icon-button" onClick={onClose}>×</button>}</div></header>
    {!snapshot.capabilities.list.available && !loading && <div className="mcp-capability-banner"><strong>MCP 管理 API 尚未接入</strong><span>{snapshot.capabilities.list.reason ?? '当前 Runtime 不支持读取 MCP Server 列表。'}</span></div>}
    {oauthNotice && <div className="mcp-oauth-notice"><strong>OAuth</strong><span>{oauthNotice}</span><button type="button" onClick={() => setOAuthNotice(undefined)}>关闭</button></div>}
    {error && <div className="mcp-global-error"><strong>Runtime 操作失败</strong><span>{error}</span><button onClick={() => void load()}>重试</button></div>}
    <div className="mcp-center-body"><main className="mcp-server-pane">
      <div className="mcp-toolbar"><div className="mcp-search"><span>⌕</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索 Server 或工具…" /></div><select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="all">全部状态</option><option value="connected">已连接</option><option value="disconnected">未连接</option><option value="authRequired">需要授权</option><option value="error">异常</option><option value="disabled">已停用</option></select></div>
      <div className="mcp-summary"><strong>{filtered.length}</strong><span>个 Server</span><i /> <span>{snapshot.servers.reduce((sum, server) => sum + server.tools.length, 0)} 项工具能力</span></div>
      <div className="mcp-server-list">{filtered.map((server) => <button key={server.id} className={`mcp-server-row ${selectedId === server.id ? 'selected' : ''}`} onClick={() => setSelectedId(server.id)}><span className={`mcp-status-dot ${server.status}`} /><span className="mcp-server-glyph small">{server.name.slice(0, 2).toUpperCase()}</span><span className="mcp-server-copy"><strong>{server.name}</strong><small>{server.description ?? `${server.transport} server`}</small><em>{server.tools.length} tools · {statusText[server.status]}</em></span>{!server.readonly && <span role="switch" aria-checked={server.enabled} className={`mcp-toggle ${server.enabled ? 'on' : ''} ${!snapshot.capabilities.toggle.available ? 'unavailable' : ''}`} title={snapshot.capabilities.toggle.reason} onClick={(event) => { event.stopPropagation(); if (controller.setEnabled && snapshot.capabilities.toggle.available) void invoke(server.id, () => controller.setEnabled!(server.id, !server.enabled)); }}><i /></span>}</button>)}</div>
      {!loading && !filtered.length && <div className="mcp-empty"><div>⌁</div><strong>{snapshot.servers.length ? '没有匹配的 Server' : '尚未配置 MCP Server'}</strong><p>{snapshot.capabilities.create.available ? '添加 Server，让 Agent 安全访问外部工具和上下文。' : '等待 Runtime 提供 MCP 管理能力后，可在这里管理连接。'}</p></div>}
    </main>{selected ? <McpServerDetail server={selected} busy={busyId === selected.id} reconnect={snapshot.capabilities.reconnect} oauthStart={snapshot.capabilities.oauthStart} oauthCallback={snapshot.capabilities.oauthCallback} update={snapshot.capabilities.update} remove={snapshot.capabilities.remove} authorization={authorization?.serverId === selected.id ? authorization : undefined} onEdit={() => setEditing(selected)} onReconnect={() => controller.reconnect && void invoke(selected.id, () => controller.reconnect!(selected.id))} onOAuth={() => void startOAuth(selected)} onOpenAuthorization={() => authorization && (onOpenExternal ? onOpenExternal(authorization.authorizationUrl) : setOAuthNotice(`授权地址：${authorization.authorizationUrl}`))} onRemove={() => setConfirming(selected)} /> : <aside className="mcp-detail placeholder"><span>选择一个 Server 查看连接和工具详情</span></aside>}</div>
    {editing && <McpServerForm server={editing === 'new' ? undefined : editing} busy={busyId === 'form'} onCancel={() => setEditing(undefined)} onSubmit={(draft) => void save(draft)} />}
    {confirming && <div className="mcp-dialog-backdrop" onMouseDown={() => setConfirming(undefined)}><div className="mcp-confirm" role="alertdialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}><span className="mcp-eyebrow">DESTRUCTIVE ACTION</span><h2>删除 {confirming.name}？</h2><p>该 Server 的配置会从 Runtime 中移除。此操作无法撤销。</p><footer><button className="mcp-button subtle" onClick={() => setConfirming(undefined)}>取消</button><button className="mcp-button danger" disabled={busyId === confirming.id} onClick={() => controller.remove && void invoke(confirming.id, async () => { await controller.remove!(confirming.id); setConfirming(undefined); })}>确认删除</button></footer></div></div>}
  </section>;
}
