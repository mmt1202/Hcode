import { useCallback, useEffect, useMemo, useState } from 'react';
import { InboxDetail } from './InboxDetail';
import { InboxItemRow } from './InboxItemRow';
import { NotificationPreferences } from './NotificationPreferences';
import type {
  DesktopNotificationPreferences,
  InboxActionInput,
  InboxBulkAction,
  InboxCapabilities,
  InboxFilterKind,
  InboxItemState,
  InboxMatureProps,
  InboxQuery,
  InboxSnapshot,
} from './types';
import './inbox-mature.css';

const unavailable = { available: false, reason: '当前 Runtime 未提供此能力' };
const emptyCapabilities: InboxCapabilities = {
  list: unavailable,
  approve: unavailable,
  reject: unavailable,
  submitInput: unavailable,
  retry: unavailable,
  cancel: unavailable,
  bulk: unavailable,
  navigate: unavailable,
  desktopNotifications: unavailable,
};
const disabledPreferences: DesktopNotificationPreferences = {
  enabled: false,
  approvals: false,
  failedTasks: false,
  inputRequired: false,
  completed: false,
  sound: false,
  onlyWhenUnfocused: true,
};
const kindTabs: Array<{ id: InboxFilterKind; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'approval', label: '审批' },
  { id: 'failedTask', label: '失败' },
  { id: 'inputRequired', label: '需要输入' },
  { id: 'completed', label: '已完成' },
];

export default function InboxMature({ controller, initialKind = 'all', onClose }: InboxMatureProps) {
  const [kind, setKind] = useState<InboxFilterKind>(initialKind);
  const [state, setState] = useState<InboxItemState | 'all'>('all');
  const [search, setSearch] = useState('');
  const [snapshot, setSnapshot] = useState<InboxSnapshot>({ items: [], capabilities: emptyCapabilities });
  const [selectedId, setSelectedId] = useState<string>();
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [preferences, setPreferences] = useState<DesktopNotificationPreferences>(disabledPreferences);

  const query = useMemo<InboxQuery>(() => ({ kind, state, search: search.trim() || undefined }), [kind, search, state]);
  const capabilities = useMemo<InboxCapabilities>(() => ({
    ...snapshot.capabilities,
    approve: controller.act ? snapshot.capabilities.approve : unavailable,
    reject: controller.act ? snapshot.capabilities.reject : unavailable,
    submitInput: controller.act ? snapshot.capabilities.submitInput : unavailable,
    retry: controller.act ? snapshot.capabilities.retry : unavailable,
    cancel: controller.act ? snapshot.capabilities.cancel : unavailable,
    bulk: controller.bulkAct ? snapshot.capabilities.bulk : unavailable,
    navigate: controller.navigate ? snapshot.capabilities.navigate : unavailable,
    desktopNotifications: controller.updateNotificationPreferences && snapshot.notificationPreferences
      ? snapshot.capabilities.desktopNotifications
      : unavailable,
  }), [controller, snapshot.capabilities, snapshot.notificationPreferences]);
  const load = useCallback(async (request: InboxQuery, signal?: AbortSignal) => {
    setLoading(true); setError(undefined);
    try {
      const next = await controller.load(request, signal);
      if (signal?.aborted) return;
      setSnapshot(next);
      if (next.notificationPreferences) setPreferences(next.notificationPreferences);
      setSelectedId((current) => current && next.items.some((item) => item.id === current) ? current : next.items[0]?.id);
      setChecked((current) => new Set([...current].filter((id) => next.items.some((item) => item.id === id))));
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [controller]);

  useEffect(() => {
    const abort = new AbortController();
    const timer = window.setTimeout(() => void load(query, abort.signal), 160);
    return () => { window.clearTimeout(timer); abort.abort(); };
  }, [load, query]);

  const selected = snapshot.items.find((item) => item.id === selectedId);
  const allChecked = snapshot.items.length > 0 && snapshot.items.every((item) => checked.has(item.id));
  const unreadCount = snapshot.items.filter((item) => item.state === 'unread').length;
  const action = async (input: InboxActionInput) => {
    if (!selected || !controller.act) return;
    setBusy(selected.id); setError(undefined);
    try { await controller.act(selected.id, input); await load(query); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(undefined); }
  };
  const bulkAction = async (nextAction: InboxBulkAction) => {
    if (!controller.bulkAct || checked.size === 0) return;
    setBusy('bulk'); setError(undefined);
    try { await controller.bulkAct([...checked], nextAction); setChecked(new Set()); await load(query); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(undefined); }
  };
  const savePreferences = async () => {
    if (!controller.updateNotificationPreferences) return;
    setBusy('preferences'); setError(undefined);
    try { setPreferences(await controller.updateNotificationPreferences(preferences)); setPreferencesOpen(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(undefined); }
  };

  return <section className="inbox-mature">
    <header className="inbox-topbar">
      <div><span className="inbox-eyebrow">ACTION CENTER</span><h1>通知与审批</h1><p>集中处理需要你介入的 Runtime 事件。</p></div>
      <div><button className="inbox-button subtle" disabled={loading} onClick={() => void load(query)}>{loading ? '同步中…' : '刷新'}</button><button className="inbox-icon-button" aria-label="桌面通知偏好" onClick={() => setPreferencesOpen(true)}>◉</button>{onClose && <button className="inbox-icon-button" aria-label="关闭" onClick={onClose}>×</button>}</div>
    </header>
    {!capabilities.list.available && !loading && <div className="inbox-capability-banner"><strong>收件箱 Runtime 尚未接入</strong><span>{capabilities.list.reason ?? '无法读取真实审批和任务通知。'}</span></div>}
    {error && <div className="inbox-global-error"><strong>Runtime 操作失败</strong><span>{error}</span><button onClick={() => void load(query)}>重试</button></div>}
    <nav className="inbox-tabs" aria-label="通知类型">{kindTabs.map((tab) => <button key={tab.id} className={kind === tab.id ? 'active' : ''} onClick={() => { setKind(tab.id); setChecked(new Set()); }}>{tab.label}</button>)}</nav>
    <div className="inbox-layout">
      <main className="inbox-list-pane">
        <div className="inbox-toolbar">
          <label className="inbox-search"><span>⌕</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索项目、任务或通知…" /></label>
          <select value={state} onChange={(event) => setState(event.target.value as InboxItemState | 'all')}><option value="all">全部状态</option><option value="unread">未读</option><option value="read">已读</option><option value="resolved">已处理</option><option value="archived">已归档</option></select>
        </div>
        <div className="inbox-list-summary"><label><input type="checkbox" checked={allChecked} onChange={(event) => setChecked(event.target.checked ? new Set(snapshot.items.map((item) => item.id)) : new Set())} />全选</label><span><strong>{snapshot.items.length}</strong> 条通知 · <strong>{unreadCount}</strong> 条未读</span></div>
        {checked.size > 0 && <div className="inbox-bulk-bar"><strong>已选 {checked.size} 条</strong><div><button disabled={busy === 'bulk' || !capabilities.bulk.available} title={capabilities.bulk.reason} onClick={() => void bulkAction('markRead')}>标为已读</button><button disabled={busy === 'bulk' || !capabilities.bulk.available} title={capabilities.bulk.reason} onClick={() => void bulkAction('resolve')}>完成处理</button><button disabled={busy === 'bulk' || !capabilities.bulk.available} title={capabilities.bulk.reason} onClick={() => void bulkAction('archive')}>归档</button></div></div>}
        <div className="inbox-list">{snapshot.items.map((item) => <InboxItemRow key={item.id} item={item} selected={selectedId === item.id} checked={checked.has(item.id)} onSelect={() => setSelectedId(item.id)} onCheck={(value) => setChecked((current) => { const next = new Set(current); if (value) next.add(item.id); else next.delete(item.id); return next; })} />)}</div>
        {!loading && snapshot.items.length === 0 && <div className="inbox-empty"><span>✓</span><strong>{capabilities.list.available ? '这里已经处理完了' : '没有可显示的真实通知'}</strong><p>{capabilities.list.available ? '新的审批、失败任务和完成通知会出现在这里。' : '等待 Runtime 提供收件箱能力后，此处会显示真实事件。'}</p></div>}
      </main>
      <InboxDetail key={selected?.id ?? 'empty'} item={selected} capabilities={capabilities} busy={busy === selected?.id} onAction={(input) => void action(input)} onNavigate={() => { if (selected && capabilities.navigate.available) void controller.navigate?.(selected); }} />
    </div>
    {preferencesOpen && <NotificationPreferences preferences={preferences} capability={capabilities.desktopNotifications} busy={busy === 'preferences'} onChange={setPreferences} onSave={() => void savePreferences()} onClose={() => setPreferencesOpen(false)} />}
  </section>;
}
