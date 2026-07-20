import { useState } from 'react';
import type {
  BotCapabilityAvailability,
  BotChannel,
  BotChannelDraft,
  BotPairingState,
  BotSecretReference,
  BotSecretReferenceKind,
} from './types';

const platformLabel = { qq: 'QQ', weChat: '微信', feishu: '飞书 / Lark' } as const;
const statusLabel: Record<BotChannel['status'], string> = {
  connected: '已连接', connecting: '连接中', disconnected: '未连接', disabled: '已停用',
  missingCredential: '缺少凭据引用', pairing: '配对中', authRequired: '需要授权', error: '连接异常', unavailable: '状态不可用',
};

interface ChannelDetailProps {
  channel?: BotChannel;
  busy: boolean;
  channelConfig: BotCapabilityAvailability;
  credentialReference: BotCapabilityAvailability;
  pairing: BotCapabilityAvailability;
  reconnect: BotCapabilityAvailability;
  onSaveChannel(draft: BotChannelDraft): void;
  onSaveCredential(reference: BotSecretReference): void;
  onStartPairing(): void;
  onCancelPairing(): void;
  onReconnect(): void;
}

export function ChannelDetail(props: ChannelDetailProps) {
  const { channel, busy, channelConfig, credentialReference, pairing, reconnect } = props;
  const [editing, setEditing] = useState(false);
  const [credentialOpen, setCredentialOpen] = useState(false);
  if (!channel) return <aside className="bot-channel-detail empty"><span>◌</span><strong>选择一个 Bot 渠道</strong><p>查看真实连接状态、凭据引用和配对信息。</p></aside>;
  return <aside className="bot-channel-detail">
    <header><PlatformMark platform={channel.platform} /><div><span className="bot-eyebrow">{platformLabel[channel.platform]}</span><h2>{channel.displayName}</h2><p><i className={`bot-status-dot ${channel.status}`} />{statusLabel[channel.status]}</p></div><button className="bot-button subtle" disabled={!channelConfig.available || channel.readonly} title={channelConfig.reason} onClick={() => setEditing(true)}>配置</button></header>
    <div className="bot-detail-scroll">
      {channel.error && <section className="bot-runtime-error"><span>RUNTIME ERROR</span><strong>{channel.error.message}</strong>{channel.error.code && <code>{channel.error.code}</code>}{channel.error.details && <details><summary>查看技术详情</summary><pre>{channel.error.details}</pre></details>}{channel.error.retryable && <button className="bot-button" disabled={!reconnect.available || busy} title={reconnect.reason} onClick={props.onReconnect}>重新连接</button>}</section>}
      <section><div className="bot-section-title"><h3>连接</h3><span className={`bot-status-pill ${channel.status}`}>{statusLabel[channel.status]}</span></div><dl className="bot-metadata"><div><dt>平台</dt><dd>{platformLabel[channel.platform]}</dd></div><div><dt>账号标识</dt><dd>{channel.accountId ?? '未配置'}</dd></div><div><dt>网关端点</dt><dd>{channel.endpoint ?? '使用 Runtime 默认端点'}</dd></div>{channel.connectedAt && <div><dt>连接时间</dt><dd>{new Date(channel.connectedAt).toLocaleString()}</dd></div>}{channel.lastMessageAt && <div><dt>最近消息</dt><dd>{new Date(channel.lastMessageAt).toLocaleString()}</dd></div>}</dl><button className="bot-button wide" disabled={!reconnect.available || busy} title={reconnect.reason} onClick={props.onReconnect}>{busy ? '连接中…' : '重新连接'}</button>{!reconnect.available && <Unavailable capability={reconnect} />}</section>
      <section><div className="bot-section-title"><h3>安全凭据</h3><span>仅保存引用</span></div><div className="bot-secret-card"><div><span>{channel.credential?.kind === 'envKey' ? 'ENVIRONMENT' : 'SECRET STORE'}</span><strong>{channel.credential?.reference ?? '尚未配置凭据引用'}</strong><small>{channel.credential?.configured ? 'Runtime 已确认引用存在' : '未确认引用可用'}</small></div><button className="bot-button subtle" disabled={!credentialReference.available || channel.readonly} title={credentialReference.reason} onClick={() => setCredentialOpen(true)}>更改引用</button></div><p className="bot-security-note">HCode 不读取、显示或保存平台 Secret 明文。</p></section>
      <PairingCard pairing={channel.pairing} capability={pairing} busy={busy} onStart={props.onStartPairing} onCancel={props.onCancelPairing} />
    </div>
    {editing && <ChannelForm channel={channel} busy={busy} onClose={() => setEditing(false)} onSave={(draft) => { props.onSaveChannel(draft); setEditing(false); }} />}
    {credentialOpen && <CredentialForm channel={channel} busy={busy} onClose={() => setCredentialOpen(false)} onSave={(reference) => { props.onSaveCredential(reference); setCredentialOpen(false); }} />}
  </aside>;
}

function PlatformMark({ platform }: { platform: BotChannel['platform'] }) { return <span className={`bot-platform-mark ${platform}`}>{platform === 'qq' ? 'Q' : platform === 'weChat' ? '微' : '飞'}</span>; }

function PairingCard({ pairing, capability, busy, onStart, onCancel }: { pairing: BotPairingState; capability: BotCapabilityAvailability; busy: boolean; onStart(): void; onCancel(): void }) {
  return <section><div className="bot-section-title"><h3>设备配对</h3><span>{pairing.status}</span></div><div className={`bot-pairing-card ${pairing.status}`}><div><strong>{pairing.status === 'paired' ? '已完成配对' : pairing.status === 'pending' ? '等待平台确认' : pairing.status === 'notRequired' ? '此渠道无需配对' : '尚未配对'}</strong>{pairing.pairedIdentity && <p>{pairing.pairedIdentity}</p>}{pairing.displayCode && <code>{pairing.displayCode}</code>}{pairing.verificationUrl && <small>{pairing.verificationUrl}</small>}{pairing.expiresAt && <small>有效期至 {new Date(pairing.expiresAt).toLocaleTimeString()}</small>}{pairing.error && <p className="bot-danger-text">{pairing.error.message}</p>}</div>{pairing.status === 'pending' ? <button className="bot-button subtle" disabled={!capability.available || busy} onClick={onCancel}>取消配对</button> : pairing.status !== 'paired' && pairing.status !== 'notRequired' ? <button className="bot-button" disabled={!capability.available || busy} title={capability.reason} onClick={onStart}>开始配对</button> : null}</div>{!capability.available && <Unavailable capability={capability} />}</section>;
}

function ChannelForm({ channel, busy, onClose, onSave }: { channel: BotChannel; busy: boolean; onClose(): void; onSave(draft: BotChannelDraft): void }) {
  const [displayName, setDisplayName] = useState(channel.displayName); const [accountId, setAccountId] = useState(channel.accountId ?? ''); const [endpoint, setEndpoint] = useState(channel.endpoint ?? '');
  return <div className="bot-modal-backdrop" onMouseDown={onClose}><form className="bot-modal" onSubmit={(event) => { event.preventDefault(); onSave({ id: channel.id, platform: channel.platform, displayName: displayName.trim(), enabled: channel.enabled, accountId: accountId.trim() || undefined, endpoint: endpoint.trim() || undefined }); }} onMouseDown={(event) => event.stopPropagation()}><header><div><span className="bot-eyebrow">CHANNEL CONFIG</span><h2>配置 {platformLabel[channel.platform]}</h2></div><button type="button" onClick={onClose}>×</button></header><label>显示名称<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label><label>Bot 账号标识<input value={accountId} onChange={(event) => setAccountId(event.target.value)} placeholder="Bot UIN / App ID" /></label><label>网关端点<input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} placeholder="由 Runtime 支持的 HTTPS / WSS 地址" /></label><footer><button type="button" className="bot-button subtle" onClick={onClose}>取消</button><button className="bot-button primary" disabled={busy || !displayName.trim()}>保存配置</button></footer></form></div>;
}

function CredentialForm({ channel, busy, onClose, onSave }: { channel: BotChannel; busy: boolean; onClose(): void; onSave(reference: BotSecretReference): void }) {
  const [kind, setKind] = useState<BotSecretReferenceKind>(channel.credential?.kind ?? 'envKey'); const [reference, setReference] = useState(channel.credential?.reference ?? ''); const valid = kind === 'secretRef' ? /^secret::[^:]+::[^:]+$/.test(reference.trim()) : /^[A-Z_][A-Z0-9_]*$/.test(reference.trim());
  return <div className="bot-modal-backdrop" onMouseDown={onClose}><form className="bot-modal" onSubmit={(event) => { event.preventDefault(); if (valid) onSave({ kind, reference: reference.trim(), configured: false }); }} onMouseDown={(event) => event.stopPropagation()}><header><div><span className="bot-eyebrow">SECRET REFERENCE</span><h2>安全凭据引用</h2></div><button type="button" onClick={onClose}>×</button></header><div className="bot-segmented"><button type="button" className={kind === 'envKey' ? 'active' : ''} onClick={() => setKind('envKey')}>环境变量</button><button type="button" className={kind === 'secretRef' ? 'active' : ''} onClick={() => setKind('secretRef')}>Secret Store</button></div><label>{kind === 'envKey' ? '环境变量名称' : 'Secret 引用'}<input autoFocus value={reference} onChange={(event) => setReference(event.target.value)} placeholder={kind === 'envKey' ? 'FEISHU_APP_SECRET' : 'secret::bot::feishu'} /><small>{kind === 'envKey' ? '只保存环境变量名，不读取变量内容。' : '格式：secret::namespace::key'}</small></label>{reference && !valid && <p className="bot-form-error">引用格式不正确</p>}<footer><button type="button" className="bot-button subtle" onClick={onClose}>取消</button><button className="bot-button primary" disabled={busy || !valid}>保存引用</button></footer></form></div>;
}

function Unavailable({ capability }: { capability: BotCapabilityAvailability }) { return <small className="bot-unavailable">{capability.reason ?? '当前 Runtime 不支持此操作'}</small>; }
