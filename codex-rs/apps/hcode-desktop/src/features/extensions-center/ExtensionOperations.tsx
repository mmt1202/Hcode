import type { ReturnTypeOfUseExtensionOperations } from './internalTypes';
import type {
  ControlCapabilityRecord,
  DocsSourceStatus,
  ExtensionAuditAction,
  ExtensionAuditEvent,
  ExtensionsCenterSection,
  KnowledgeCitation,
  KnowledgeCitationsProps,
  RuntimeCapabilityAvailability,
} from './types';

type Operations = ReturnTypeOfUseExtensionOperations;

const docsStatus: Record<DocsSourceStatus['status'], string> = {
  current: '已是最新', updateAvailable: '有可用更新', syncing: '正在增量更新',
  error: '更新异常', unavailable: '状态不可用',
};
const auditAction: Record<ExtensionAuditAction, string> = {
  install: '安装', authenticate: '认证', invoke: '调用', update: '更新',
  enable: '启用', disable: '停用', uninstall: '卸载',
};
const controlStatus: Record<ControlCapabilityRecord['status'], string> = {
  available: '可用', disabled: '已停用', permissionRequired: '需要权限',
  denied: '权限被拒绝', unavailable: 'Unavailable', error: '状态异常',
};
const permissionStatus: Record<ControlCapabilityRecord['permissions'][number]['status'], string> = {
  granted: '已授权', required: '需要授权', denied: '已拒绝', unavailable: 'Unavailable',
};

function Unavailable({ capability }: { capability: RuntimeCapabilityAvailability }) {
  return capability.available ? null : <div className="ec-operation-unavailable"><strong>当前 Runtime 不支持</strong><span>{capability.reason}</span></div>;
}

function SectionHeader({ title, description, capability }: { title: string; description: string; capability: RuntimeCapabilityAvailability }) {
  return <header className="ec-operation-header"><div><h2>{title}</h2><p>{description}</p></div><span className={capability.available ? 'available' : 'unavailable'}>{capability.available ? 'Runtime 已接入' : 'Unavailable'}</span></header>;
}

function CitationCard({ citation, onOpenExternal }: { citation: KnowledgeCitation; onOpenExternal?: (url: string) => void }) {
  const bounded = citation.injectionLimitCharacters !== undefined;
  const withinLimit = bounded && (citation.injectedCharacters ?? 0) <= citation.injectionLimitCharacters!;
  return <article className="ec-citation-card">
    <header><strong>{citation.title}</strong>{citation.sourceVersion && <code>{citation.sourceVersion}</code>}</header>
    <p className="ec-citation-source">{citation.source}{citation.startLine !== undefined ? ` · L${citation.startLine}${citation.endLine !== undefined ? `–${citation.endLine}` : ''}` : ''}</p>
    {citation.excerpt && <blockquote>{citation.excerpt}</blockquote>}
    <footer><span>{citation.retrievedAt ? new Date(citation.retrievedAt).toLocaleString() : 'Runtime 未提供检索时间'}</span><span className={withinLimit ? 'bounded' : 'unknown'}>{bounded ? `注入 ${citation.injectedCharacters ?? 0}/${citation.injectionLimitCharacters} 字符${citation.truncated ? ' · 已截断' : ''}` : '上下文边界未报告'}</span>{citation.uri && <button type="button" onClick={() => onOpenExternal?.(citation.uri!)} disabled={!onOpenExternal} title={onOpenExternal ? citation.uri : '宿主未提供打开外部来源的 API'}>打开来源</button>}</footer>
  </article>;
}

export function KnowledgeCitations({ citations, emptyLabel = 'Runtime 暂未报告知识引用', onOpenExternal }: KnowledgeCitationsProps) {
  if (!citations.length) return <div className="ec-operation-empty">{emptyLabel}</div>;
  return <div className="ec-citation-list">{citations.map((citation) => <CitationCard key={citation.id} citation={citation} onOpenExternal={onOpenExternal} />)}</div>;
}

export function KnowledgePanel({ operations, onOpenExternal }: { operations: Operations; onOpenExternal?: (url: string) => void }) {
  const capability = operations.snapshot.capabilities.knowledgeCitations;
  return <section className="ec-operation-panel"><SectionHeader title="Knowledge 引用" description="查看 Agent 使用的知识来源、定位和有界注入量。" capability={capability} /><Unavailable capability={capability} />
    {capability.available && <KnowledgeCitations citations={operations.snapshot.citations} onOpenExternal={onOpenExternal} />}
  </section>;
}

export function DocsPanel({ operations }: { operations: Operations }) {
  const statusCapability = operations.snapshot.capabilities.docsStatus;
  const updateCapability = operations.snapshot.capabilities.docsUpdate;
  return <section className="ec-operation-panel"><SectionHeader title="Docs 版本与更新" description="跟踪文档源版本、索引时间和增量更新状态。" capability={statusCapability} /><Unavailable capability={statusCapability} />
    <div className="ec-docs-list">{operations.snapshot.docsSources.map((source) => <article key={source.id} className="ec-docs-card"><header><div><strong>{source.name}</strong><span className={source.status}>{docsStatus[source.status]}</span></div>{source.sourceUrl && <small>{source.sourceUrl}</small>}</header><dl><div><dt>当前版本</dt><dd>{source.sourceVersion ?? 'Runtime 未报告'}</dd></div><div><dt>可用版本</dt><dd>{source.availableVersion ?? '未报告'}</dd></div><div><dt>索引时间</dt><dd>{source.indexedAt ? new Date(source.indexedAt).toLocaleString() : '未报告'}</dd></div><div><dt>更新方式</dt><dd>{source.supportsIncrementalUpdate ? '增量更新' : 'Runtime 未提供增量更新'}</dd></div></dl>{source.error && <p className="ec-inline-error">{source.error}</p>}<footer><button className="btn btn-primary btn-sm" disabled={!updateCapability.available || !source.supportsIncrementalUpdate || source.status === 'syncing' || operations.busyId === `docs:${source.id}`} title={updateCapability.reason} onClick={() => void operations.updateDocs(source.id)}>{source.status === 'syncing' || operations.busyId === `docs:${source.id}` ? '更新中…' : '增量更新'}</button>{!updateCapability.available && <span>{updateCapability.reason ?? '当前 Runtime 不支持更新'}</span>}</footer></article>)}</div>
    {statusCapability.available && !operations.snapshot.docsSources.length && <div className="ec-operation-empty">Runtime 暂未报告 Docs 数据源</div>}
  </section>;
}

function ControlCard({ record, operations }: { record: ControlCapabilityRecord; operations: Operations }) {
  const configure = operations.snapshot.capabilities.controlConfigure;
  const permission = operations.snapshot.capabilities.controlPermission;
  const busy = operations.busyId === `control:${record.kind}`;
  return <article className="ec-control-card"><header><div><strong>{record.name}</strong><span className={record.status}>{controlStatus[record.status]}</span></div><button type="button" className={`ec-switch ${record.enabled ? 'on' : ''}`} disabled={busy || !configure.available || record.status === 'unavailable'} title={configure.reason} onClick={() => void operations.setControlEnabled(record.kind, !record.enabled)}><span /></button></header><p>{record.description ?? record.reason ?? 'Runtime 未提供能力说明'}</p>{record.status === 'unavailable' && <div className="ec-control-unavailable">{record.reason ?? '当前 Runtime 未提供此控制能力'}</div>}<dl><div><dt>平台</dt><dd>{record.platform ?? '未报告'}</dd></div><div><dt>最近检查</dt><dd>{record.lastCheckedAt ? new Date(record.lastCheckedAt).toLocaleString() : '未报告'}</dd></div></dl>{!configure.available && <div className="ec-control-limit">控制开关 Unavailable：{configure.reason}</div>}<section><h3>权限</h3>{record.permissions.length ? record.permissions.map((item) => <div className="ec-permission-row" key={item.id}><div><strong>{item.label}</strong><small>{item.reason ?? permissionStatus[item.status]}</small></div><button className="btn btn-ghost btn-sm" disabled={!permission.available || item.status === 'granted' || item.status === 'unavailable' || operations.busyId === `permission:${record.kind}:${item.id}`} title={permission.reason} onClick={() => void operations.requestPermission(record.kind, item.id)}>{item.status === 'granted' ? '已授权' : item.status === 'unavailable' ? 'Unavailable' : '请求权限'}</button></div>) : <div className="ec-operation-empty compact">Runtime 未报告权限项</div>}{!permission.available && <div className="ec-control-limit">权限申请 Unavailable：{permission.reason}</div>}</section></article>;
}

export function AccessPanel({ operations }: { operations: Operations }) {
  const capability = operations.snapshot.capabilities.controlCapabilities;
  return <section className="ec-operation-panel"><SectionHeader title="Browser 与 Computer Use" description="只显示 Runtime 真实可用性、系统权限和控制开关。" capability={capability} /><Unavailable capability={capability} /><div className="ec-control-grid">{operations.snapshot.controlCapabilities.map((record) => <ControlCard key={record.kind} record={record} operations={operations} />)}</div>{capability.available && !operations.snapshot.controlCapabilities.length && <div className="ec-operation-empty">Runtime 暂未报告 Browser 或 Computer Use 能力</div>}</section>;
}

function AuditRow({ event }: { event: ExtensionAuditEvent }) {
  return <article className="ec-audit-row"><span className={`ec-audit-status ${event.status}`} /><div><header><strong>{event.extensionName}</strong><span>{auditAction[event.action]}</span><time>{new Date(event.occurredAt).toLocaleString()}</time></header><p>{event.message ?? event.target ?? 'Runtime 未提供附加说明'}</p><footer><span>{event.extensionKind}</span>{event.actor && <span>操作者：{event.actor}</span>}{event.requestId && <code>{event.requestId}</code>}</footer></div></article>;
}

export function AuditPanel({ operations }: { operations: Operations }) {
  const capability = operations.snapshot.capabilities.audit;
  return <section className="ec-operation-panel"><SectionHeader title="扩展审计" description="追踪安装、认证、调用、更新、禁用和卸载事件。" capability={capability} /><Unavailable capability={capability} /><div className="ec-audit-list">{operations.snapshot.auditEvents.map((event) => <AuditRow key={event.id} event={event} />)}</div>{capability.available && !operations.snapshot.auditEvents.length && <div className="ec-operation-empty">Runtime 暂未返回扩展审计记录</div>}</section>;
}

export function ExtensionOperations({ section, operations, onOpenExternal }: { section: ExtensionsCenterSection; operations: Operations; onOpenExternal?: (url: string) => void }) {
  if (section === 'knowledge') return <KnowledgePanel operations={operations} onOpenExternal={onOpenExternal} />;
  if (section === 'docs') return <DocsPanel operations={operations} />;
  if (section === 'access') return <AccessPanel operations={operations} />;
  if (section === 'audit') return <AuditPanel operations={operations} />;
  return null;
}
