import { useEffect, useMemo, useState } from 'react';
import type {
  BotAccessEntry,
  BotAccessEntryDraft,
  BotAccessListKind,
  BotApprovalRouting,
  BotCapabilityAvailability,
  BotPlatform,
} from './types';

const listKinds: Array<{ id: BotAccessListKind; label: string; description: string }> = [
  { id: 'allowedUsers', label: '用户', description: '可以向 Bot 发送私聊消息的账号' },
  { id: 'allowedGroups', label: '群组', description: '允许 Bot 响应消息的群组或频道' },
  { id: 'approvers', label: '审批人', description: '可以批准工具执行和文件修改的用户' },
  { id: 'admins', label: '管理员', description: '拥有 Bot 管理权限的用户' },
];
const platformLabel: Record<BotPlatform, string> = { qq: 'QQ', weChat: '微信', feishu: '飞书' };

interface AccessControlPanelProps {
  entries: BotAccessEntry[];
  routing: BotApprovalRouting;
  accessCapability: BotCapabilityAvailability;
  routingCapability: BotCapabilityAvailability;
  busy: boolean;
  onSaveEntry(draft: BotAccessEntryDraft): void;
  onRemoveEntry(entry: BotAccessEntry): void;
  onSaveRouting(routing: BotApprovalRouting): void;
}

export function AccessControlPanel(props: AccessControlPanelProps) {
  const [kind, setKind] = useState<BotAccessListKind>('allowedUsers');
  const [adding, setAdding] = useState(false);
  const [routing, setRouting] = useState(props.routing);
  useEffect(() => setRouting(props.routing), [props.routing]);
  const entries = useMemo(() => props.entries.filter((entry) => entry.kind === kind), [kind, props.entries]);
  const currentKind = listKinds.find((item) => item.id === kind)!;
  return <div className="bot-access-layout">
    <main className="bot-access-main">
      <header><div><span className="bot-eyebrow">ACCESS CONTROL</span><h2>允许列表</h2><p>默认拒绝未明确授权的外部身份。</p></div><button className="bot-button primary" disabled={!props.accessCapability.available} title={props.accessCapability.reason} onClick={() => setAdding(true)}>添加身份</button></header>
      {!props.accessCapability.available && <CapabilityNotice capability={props.accessCapability} title="访问控制接口不可用" />}
      <nav className="bot-subtabs">{listKinds.map((item) => <button key={item.id} className={kind === item.id ? 'active' : ''} onClick={() => setKind(item.id)}>{item.label}<span>{props.entries.filter((entry) => entry.kind === item.id).length}</span></button>)}</nav>
      <div className="bot-access-copy"><strong>{currentKind.label}</strong><span>{currentKind.description}</span></div>
      <div className="bot-access-list">{entries.map((entry) => <article key={entry.id}><span className={`bot-identity-mark ${entry.platform ?? 'global'}`}>{entry.platform ? platformLabel[entry.platform].slice(0, 1) : '全'}</span><div><strong>{entry.displayName ?? entry.externalId}</strong><code>{entry.externalId}</code><small>{entry.platform ? platformLabel[entry.platform] : '全平台'} · {entry.source ?? 'global'}</small></div>{!entry.readonly && <button disabled={!props.accessCapability.available || props.busy} title={props.accessCapability.reason} onClick={() => props.onRemoveEntry(entry)}>移除</button>}</article>)}</div>
      {entries.length === 0 && <div className="bot-inline-empty"><span>⊘</span><strong>没有已授权的{currentKind.label}</strong><p>{props.accessCapability.available ? '添加明确的外部身份后，Runtime 才会允许相关消息。' : '当前 Runtime 无法读取或修改此允许列表。'}</p></div>}
    </main>
    <aside className="bot-routing-panel">
      <span className="bot-eyebrow">APPROVAL ROUTING</span><h2>审批路由</h2><p>Bot 触发敏感工具时，将请求发送给可信身份。</p>
      {!props.routingCapability.available && <CapabilityNotice capability={props.routingCapability} title="审批路由不可用" />}
      <label>审批目标<select disabled={!props.routingCapability.available} value={routing.target} onChange={(event) => setRouting({ ...routing, target: event.target.value as BotApprovalRouting['target'] })}><option value="approvers">审批人列表</option><option value="admins">管理员列表</option><option value="originator">原消息发送者</option><option value="specific">指定用户</option></select></label>
      {routing.target === 'specific' && <label>指定用户 ID<textarea disabled={!props.routingCapability.available} rows={4} value={routing.specificUserIds.join('\n')} onChange={(event) => setRouting({ ...routing, specificUserIds: event.target.value.split(/\r?\n|,/).map((value) => value.trim()).filter(Boolean) })} placeholder="每行一个平台用户 ID" /></label>}
      <label>超时时间（秒）<input type="number" min={30} disabled={!props.routingCapability.available} value={routing.timeoutSeconds ?? ''} onChange={(event) => setRouting({ ...routing, timeoutSeconds: event.target.value ? Number(event.target.value) : undefined })} placeholder="使用 Runtime 默认值" /></label>
      <label>超时策略<select disabled={!props.routingCapability.available} value={routing.fallback} onChange={(event) => setRouting({ ...routing, fallback: event.target.value as BotApprovalRouting['fallback'] })}><option value="reject">自动拒绝</option><option value="keepPending">保持等待</option></select></label>
      <div className="bot-routing-warning"><span>!</span><p>“原消息发送者”仍需由 Runtime 验证其审批权限，界面不会绕过 Codex Approval。</p></div>
      <button className="bot-button primary wide" disabled={!props.routingCapability.available || props.busy || (routing.target === 'specific' && routing.specificUserIds.length === 0)} onClick={() => props.onSaveRouting(routing)}>{props.busy ? '保存中…' : '保存审批路由'}</button>
    </aside>
    {adding && <AccessEntryForm kind={kind} busy={props.busy} onClose={() => setAdding(false)} onSave={(draft) => { props.onSaveEntry(draft); setAdding(false); }} />}
  </div>;
}

function AccessEntryForm({ kind, busy, onClose, onSave }: { kind: BotAccessListKind; busy: boolean; onClose(): void; onSave(draft: BotAccessEntryDraft): void }) {
  const [platform, setPlatform] = useState<BotPlatform | 'global'>('global'); const [externalId, setExternalId] = useState(''); const [displayName, setDisplayName] = useState('');
  return <div className="bot-modal-backdrop" onMouseDown={onClose}><form className="bot-modal" onSubmit={(event) => { event.preventDefault(); onSave({ kind, platform: platform === 'global' ? undefined : platform, externalId: externalId.trim(), displayName: displayName.trim() || undefined }); }} onMouseDown={(event) => event.stopPropagation()}><header><div><span className="bot-eyebrow">TRUSTED IDENTITY</span><h2>添加{listKinds.find((item) => item.id === kind)?.label}</h2></div><button type="button" onClick={onClose}>×</button></header><label>平台<select value={platform} onChange={(event) => setPlatform(event.target.value as typeof platform)}><option value="global">全平台标识</option><option value="qq">QQ</option><option value="weChat">微信</option><option value="feishu">飞书</option></select></label><label>外部身份 ID<input autoFocus value={externalId} onChange={(event) => setExternalId(event.target.value)} placeholder="由平台或网关提供的稳定 ID" /></label><label>备注名称<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="可选，仅用于识别" /></label><p className="bot-security-note">只保存身份标识，不采集用户凭据或平台 Secret。</p><footer><button type="button" className="bot-button subtle" onClick={onClose}>取消</button><button className="bot-button primary" disabled={busy || !externalId.trim()}>添加</button></footer></form></div>;
}

function CapabilityNotice({ capability, title }: { capability: BotCapabilityAvailability; title: string }) { return <div className="bot-capability-notice"><strong>{title}</strong><span>{capability.reason ?? '当前 Runtime 不支持此能力'}</span></div>; }
