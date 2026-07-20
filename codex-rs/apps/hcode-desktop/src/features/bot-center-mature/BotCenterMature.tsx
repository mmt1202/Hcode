import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessControlPanel } from './AccessControlPanel';
import { ChannelDetail } from './ChannelDetail';
import { DefaultsPanel, QueuePanel, SessionMappingsPanel } from './OperationsPanels';
import type {
  BotCapabilityAvailability,
  BotCenterCapabilities,
  BotCenterMatureProps,
  BotCenterSnapshot,
  BotCenterView,
  BotChannel,
  BotChannelDraft,
  BotPlatform,
} from './types';
import './bot-center-mature.css';

const unavailable: BotCapabilityAvailability = { available: false, reason: '当前 Runtime 未提供此能力' };
const platformLabel: Record<BotPlatform, string> = { qq: 'QQ', weChat: '微信', feishu: '飞书 / Lark' };
const statusLabel: Record<BotChannel['status'], string> = { connected: '已连接', connecting: '连接中', disconnected: '未连接', disabled: '已停用', missingCredential: '缺少凭据', pairing: '配对中', authRequired: '需要授权', error: '异常', unavailable: '不可用' };
const views: Array<{ id: BotCenterView; label: string; mark: string }> = [
  { id: 'channels', label: '渠道', mark: '◉' }, { id: 'access', label: '访问与审批', mark: '⌁' },
  { id: 'sessions', label: '会话', mark: '↔' }, { id: 'queue', label: '队列', mark: '≡' },
  { id: 'defaults', label: '默认配置', mark: '⚙' },
];

export default function BotCenterMature({ controller, initialView = 'channels', onClose }: BotCenterMatureProps) {
  const [view, setView] = useState<BotCenterView>(initialView);
  const [snapshot, setSnapshot] = useState<BotCenterSnapshot>();
  const [selectedChannelId, setSelectedChannelId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string>();
  const [error, setError] = useState<string>();
  const [creatingChannel, setCreatingChannel] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError(undefined);
    try {
      const next = await controller.load(signal);
      if (signal?.aborted) return;
      setSnapshot(next);
      setSelectedChannelId((current) => current && next.channels.some((channel) => channel.id === current) ? current : next.channels[0]?.id);
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    } finally { if (!signal?.aborted) setLoading(false); }
  }, [controller]);
  useEffect(() => { const abort = new AbortController(); void load(abort.signal); return () => abort.abort(); }, [load]);

  const capabilities = useMemo<BotCenterCapabilities>(() => {
    if (!snapshot) return { read: unavailable, channelConfig: unavailable, channelToggle: unavailable, credentialReference: unavailable, pairing: unavailable, accessControl: unavailable, approvalRouting: unavailable, sessionMapping: unavailable, defaults: unavailable, queueControl: unavailable, reconnect: unavailable };
    return {
      ...snapshot.capabilities,
      channelConfig: controller.saveChannel ? snapshot.capabilities.channelConfig : unavailable,
      channelToggle: controller.setChannelEnabled ? snapshot.capabilities.channelToggle : unavailable,
      credentialReference: controller.saveCredentialReference ? snapshot.capabilities.credentialReference : unavailable,
      pairing: controller.startPairing ? snapshot.capabilities.pairing : unavailable,
      accessControl: controller.saveAccessEntry && controller.removeAccessEntry ? snapshot.capabilities.accessControl : unavailable,
      approvalRouting: controller.saveApprovalRouting ? snapshot.capabilities.approvalRouting : unavailable,
      sessionMapping: controller.saveSessionMapping && controller.removeSessionMapping ? snapshot.capabilities.sessionMapping : unavailable,
      defaults: controller.saveDefaults ? snapshot.capabilities.defaults : unavailable,
      queueControl: controller.retryQueueItem && controller.cancelQueueItem && controller.setQueuePaused ? snapshot.capabilities.queueControl : unavailable,
      reconnect: controller.reconnect ? snapshot.capabilities.reconnect : unavailable,
    };
  }, [controller, snapshot]);
  const selectedChannel = snapshot?.channels.find((channel) => channel.id === selectedChannelId);

  const run = async (id: string, operation: () => Promise<unknown>) => {
    setBusyId(id); setError(undefined);
    try { await operation(); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusyId(undefined); }
  };
  const saveChannel = async (draft: BotChannelDraft) => {
    if (!controller.saveChannel) return;
    setBusyId(draft.id ?? 'new-channel'); setError(undefined);
    try { const saved = await controller.saveChannel(draft); await load(); setSelectedChannelId(saved.id); setCreatingChannel(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusyId(undefined); }
  };

  return <section className="bot-center-mature">
    <header className="bot-center-topbar"><div><span className="bot-eyebrow">EXTERNAL COLLABORATION</span><h1>Bot 管理中心</h1><p>安全连接 QQ、微信和飞书，并将消息交给现有 HCode Runtime。</p></div><div><button className="bot-button subtle" disabled={loading} onClick={() => void load()}>{loading ? '同步中…' : '刷新'}</button>{onClose && <button className="bot-icon-button" aria-label="关闭" onClick={onClose}>×</button>}</div></header>
    {error && <div className="bot-global-error"><strong>Runtime 操作失败</strong><span>{error}</span><button onClick={() => void load()}>重试</button></div>}
    {snapshot && !capabilities.read.available && <div className="bot-capability-banner"><strong>Bot Runtime 尚未接入</strong><span>{capabilities.read.reason ?? '当前只能查看不可用说明，不能生成或假设连接状态。'}</span></div>}
    {snapshot?.issues.length ? <div className="bot-validation-banner"><strong>{snapshot.issues.length} 项配置问题</strong><span>{snapshot.issues.map((issue) => `${issue.platform ? platformLabel[issue.platform] : '全局'} · ${issue.message}`).join('；')}</span></div> : null}
    <div className="bot-center-shell">
      <nav className="bot-center-nav">{views.map((item) => <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id)}><span>{item.mark}</span>{item.label}{item.id === 'queue' && snapshot && snapshot.queue.failedCount > 0 && <em>{snapshot.queue.failedCount}</em>}</button>)}</nav>
      <div className="bot-center-content">
        {!snapshot ? <div className="bot-loading-state"><span>{loading ? '···' : '!'}</span><strong>{loading ? '正在读取 Bot Runtime…' : '无法读取 Bot Runtime'}</strong><p>{error ?? '没有返回任何真实 Bot 数据。'}</p></div> : <>
          {view === 'channels' && <div className="bot-channels-layout"><main className="bot-channel-list-pane"><header><div><h2>渠道连接</h2><p>{snapshot.channels.length} 个已配置渠道</p></div><button className="bot-button primary" disabled={!capabilities.channelConfig.available} title={capabilities.channelConfig.reason} onClick={() => setCreatingChannel(true)}>添加渠道</button></header><div className="bot-channel-list">{snapshot.channels.map((channel) => <article key={channel.id} className={selectedChannelId === channel.id ? 'selected' : ''} onClick={() => setSelectedChannelId(channel.id)}><span className={`bot-platform-mark small ${channel.platform}`}>{channel.platform === 'qq' ? 'Q' : channel.platform === 'weChat' ? '微' : '飞'}</span><div><strong>{channel.displayName}</strong><small>{platformLabel[channel.platform]}{channel.accountId ? ` · ${channel.accountId}` : ''}</small><span><i className={`bot-status-dot ${channel.status}`} />{statusLabel[channel.status]}</span></div>{!channel.readonly && <button role="switch" aria-checked={channel.enabled} className={`bot-switch ${channel.enabled ? 'on' : ''}`} disabled={!capabilities.channelToggle.available || busyId === channel.id} title={capabilities.channelToggle.reason} onClick={(event) => { event.stopPropagation(); if (controller.setChannelEnabled) void run(channel.id, () => controller.setChannelEnabled!(channel.id, !channel.enabled)); }}><i /></button>}</article>)}</div>{snapshot.channels.length === 0 && <div className="bot-inline-empty"><span>+</span><strong>尚未配置 Bot 渠道</strong><p>{capabilities.channelConfig.available ? '添加 QQ、微信或飞书渠道，并配置安全凭据引用。' : '当前 Runtime 不支持渠道配置。'}</p></div>}</main><ChannelDetail key={selectedChannel?.id ?? 'empty'} channel={selectedChannel} busy={busyId === selectedChannel?.id} channelConfig={capabilities.channelConfig} credentialReference={capabilities.credentialReference} pairing={capabilities.pairing} reconnect={capabilities.reconnect} onSaveChannel={(draft) => void saveChannel(draft)} onSaveCredential={(reference) => { if (selectedChannel && controller.saveCredentialReference) void run(selectedChannel.id, () => controller.saveCredentialReference!(selectedChannel.id, reference)); }} onStartPairing={() => { if (selectedChannel && controller.startPairing) void run(selectedChannel.id, () => controller.startPairing!(selectedChannel.id)); }} onCancelPairing={() => { if (selectedChannel && controller.cancelPairing) void run(selectedChannel.id, () => controller.cancelPairing!(selectedChannel.id)); }} onReconnect={() => { if (selectedChannel && controller.reconnect) void run(selectedChannel.id, () => controller.reconnect!(selectedChannel.id)); }} /></div>}
          {view === 'access' && <AccessControlPanel entries={snapshot.accessEntries} routing={snapshot.approvalRouting} accessCapability={capabilities.accessControl} routingCapability={capabilities.approvalRouting} busy={Boolean(busyId)} onSaveEntry={(draft) => { if (controller.saveAccessEntry) void run('access', () => controller.saveAccessEntry!(draft)); }} onRemoveEntry={(entry) => { if (controller.removeAccessEntry) void run(entry.id, () => controller.removeAccessEntry!(entry.id)); }} onSaveRouting={(routing) => { if (controller.saveApprovalRouting) void run('routing', () => controller.saveApprovalRouting!(routing)); }} />}
          {view === 'sessions' && <SessionMappingsPanel mappings={snapshot.sessionMappings} capability={capabilities.sessionMapping} busy={Boolean(busyId)} onSave={(draft) => { if (controller.saveSessionMapping) void run('session', () => controller.saveSessionMapping!(draft)); }} onRemove={(mapping) => { if (controller.removeSessionMapping) void run(mapping.id, () => controller.removeSessionMapping!(mapping.id)); }} />}
          {view === 'queue' && <QueuePanel queue={snapshot.queue} capability={capabilities.queueControl} busyId={busyId} onPause={(paused) => { if (controller.setQueuePaused) void run('queue', () => controller.setQueuePaused!(paused)); }} onRetry={(item) => { if (controller.retryQueueItem) void run(item.id, () => controller.retryQueueItem!(item.id)); }} onCancel={(item) => { if (controller.cancelQueueItem) void run(item.id, () => controller.cancelQueueItem!(item.id)); }} />}
          {view === 'defaults' && <DefaultsPanel defaults={snapshot.defaults} capability={capabilities.defaults} busy={busyId === 'defaults'} onSave={(defaults) => { if (controller.saveDefaults) void run('defaults', () => controller.saveDefaults!(defaults)); }} />}
        </>}
      </div>
    </div>
    {creatingChannel && <NewChannelForm busy={busyId === 'new-channel'} onClose={() => setCreatingChannel(false)} onSave={(draft) => void saveChannel(draft)} />}
  </section>;
}

function NewChannelForm({ busy, onClose, onSave }: { busy: boolean; onClose(): void; onSave(draft: BotChannelDraft): void }) {
  const [platform, setPlatform] = useState<BotPlatform>('qq'); const [displayName, setDisplayName] = useState('QQ Bot'); const [accountId, setAccountId] = useState(''); const [endpoint, setEndpoint] = useState('');
  const choosePlatform = (next: BotPlatform) => { setPlatform(next); setDisplayName(next === 'qq' ? 'QQ Bot' : next === 'weChat' ? '微信 Bot' : '飞书 Bot'); };
  return <div className="bot-modal-backdrop" onMouseDown={onClose}><form className="bot-modal" onSubmit={(event) => { event.preventDefault(); onSave({ platform, displayName: displayName.trim(), enabled: false, accountId: accountId.trim() || undefined, endpoint: endpoint.trim() || undefined }); }} onMouseDown={(event) => event.stopPropagation()}><header><div><span className="bot-eyebrow">NEW CHANNEL</span><h2>添加 Bot 渠道</h2></div><button type="button" onClick={onClose}>×</button></header><div className="bot-platform-picker">{(['qq', 'weChat', 'feishu'] as BotPlatform[]).map((item) => <button type="button" key={item} className={platform === item ? 'active' : ''} onClick={() => choosePlatform(item)}><span>{item === 'qq' ? 'Q' : item === 'weChat' ? '微' : '飞'}</span>{platformLabel[item]}</button>)}</div><label>显示名称<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label><label>Bot 账号标识<input value={accountId} onChange={(event) => setAccountId(event.target.value)} placeholder="Bot UIN / App ID，可稍后配置" /></label><label>网关端点<input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} placeholder="可选，由 Runtime 提供" /></label><p className="bot-security-note">创建后仍需单独配置 Secret 引用。此表单不接受任何明文 Secret。</p><footer><button type="button" className="bot-button subtle" onClick={onClose}>取消</button><button className="bot-button primary" disabled={busy || !displayName.trim()}>{busy ? '创建中…' : '创建渠道'}</button></footer></form></div>;
}
