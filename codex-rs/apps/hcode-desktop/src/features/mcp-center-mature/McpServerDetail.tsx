import type { McpCapabilityAvailability, McpOAuthAuthorization, McpServerRecord } from './types';

interface Props {
  server: McpServerRecord;
  busy: boolean;
  reconnect: McpCapabilityAvailability;
  oauthStart: McpCapabilityAvailability;
  oauthCallback: McpCapabilityAvailability;
  update: McpCapabilityAvailability;
  remove: McpCapabilityAvailability;
  authorization?: McpOAuthAuthorization;
  onEdit: () => void;
  onReconnect: () => void;
  onOAuth: () => void;
  onOpenAuthorization: () => void;
  onRemove: () => void;
}

const oauthLabel = { notRequired: '无需授权', signedOut: '未登录', authorizing: '授权中', authorized: '已授权', expired: '授权已过期' } as const;

function Unavailable({ capability, label = '当前 Runtime 不支持' }: { capability: McpCapabilityAvailability; label?: string }) {
  return capability.available ? null : <span className="mcp-unavailable" title={capability.reason}>{label}</span>;
}

export function McpServerDetail({ server, busy, reconnect, oauthStart, oauthCallback, update, remove, authorization, onEdit, onReconnect, onOAuth, onOpenAuthorization, onRemove }: Props) {
  return <aside className="mcp-detail">
    <header><div className="mcp-server-glyph">{server.name.slice(0, 2).toUpperCase()}</div><div><h2>{server.name}</h2><p>{server.transport} · {server.source ?? 'global'}</p></div></header>
    {server.description && <p className="mcp-description">{server.description}</p>}
    <section className="mcp-detail-actions">
      <div><button className="mcp-button" disabled={busy || !reconnect.available} onClick={onReconnect}>重新连接</button><Unavailable capability={reconnect} /></div>
      <div><button className="mcp-button" disabled={busy || !update.available || server.readonly} onClick={onEdit}>编辑配置</button><Unavailable capability={update} /></div>
    </section>
    {server.oauthStatus !== 'notRequired' && <section className="mcp-oauth-card"><div><span>OAuth</span><strong>{oauthLabel[server.oauthStatus]}</strong><small>{server.oauthProvider ?? server.name}</small>{authorization && <small>等待 Runtime 接收 OAuth 回调{authorization.expiresAt ? ` · ${new Date(authorization.expiresAt).toLocaleTimeString()} 前有效` : ''}</small>}</div><div className="mcp-oauth-actions">{authorization && <button className="mcp-button subtle" disabled={busy} onClick={onOpenAuthorization}>打开授权页</button>}<button className="mcp-button" disabled={busy || !oauthStart.available} onClick={onOAuth}>{server.oauthStatus === 'authorized' ? '重新授权' : authorization ? '重新开始' : '开始授权'}</button></div><Unavailable capability={oauthStart} label="OAuth 启动 Unavailable" />{oauthStart.available && <Unavailable capability={oauthCallback} label="OAuth 回调 Unavailable" />}</section>}
    {server.error && <section className="mcp-error-card"><span>CONNECTION ERROR</span><strong>{server.error.message}</strong>{server.error.code && <code>{server.error.code}</code>}<details><summary>查看错误详情</summary><pre>{server.error.details ?? server.error.message}</pre></details></section>}
    <section><div className="mcp-section-title"><h3>工具能力</h3><span>{server.tools.length}</span></div>{server.tools.length ? <div className="mcp-tool-list">{server.tools.map((tool) => <article key={tool.name}><div><code>{tool.name}</code>{tool.enabled === false && <em>已停用</em>}</div>{(tool.title || tool.description) && <p>{tool.title ?? tool.description}</p>}</article>)}</div> : <div className="mcp-inline-empty">Runtime 未报告工具能力</div>}</section>
    <section><div className="mcp-section-title"><h3>连接配置</h3></div><dl className="mcp-metadata"><div><dt>Transport</dt><dd>{server.transport}</dd></div>{server.command && <div><dt>Command</dt><dd><code>{server.command}</code></dd></div>}{server.url && <div><dt>URL</dt><dd><code>{server.url}</code></dd></div>}{server.cwd && <div><dt>CWD</dt><dd><code>{server.cwd}</code></dd></div>}{server.environmentKeys?.length ? <div><dt>Environment</dt><dd>{server.environmentKeys.join(', ')}</dd></div> : null}{server.lastConnectedAt && <div><dt>Last connected</dt><dd>{new Date(server.lastConnectedAt).toLocaleString()}</dd></div>}</dl></section>
    <footer><div><button className="mcp-button danger" disabled={busy || server.readonly || !remove.available} onClick={onRemove}>删除 Server</button><Unavailable capability={remove} /></div></footer>
  </aside>;
}
