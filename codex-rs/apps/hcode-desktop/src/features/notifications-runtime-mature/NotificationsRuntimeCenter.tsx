import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createNotificationsRuntimeController } from './controller';
import type { ActionResult, NotificationFilter, NotificationItem, NotificationsRuntimeCenterProps } from './types';
import './notifications-runtime-mature.css';

const FILTERS: Array<{ id: NotificationFilter; label: string }> = [
  { id: 'all', label: '全部' }, { id: 'unread', label: '未读' }, { id: 'approval', label: '审批' },
  { id: 'automation', label: '自动化' }, { id: 'runtime-error', label: 'Runtime' },
];
const KIND_LABEL = { approval: '审批请求', automation: '自动化事件', 'runtime-error': 'Runtime 错误' } as const;

function formatTime(value: number): string {
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(value);
}

function CapabilityStrip({ label, state, reason }: { label: string; state: string; reason?: string }) {
  return <span className={`nrc-capability is-${state}`} title={reason}><i />{label}: {state}</span>;
}

export function NotificationsRuntimeCenter({ sources, className = '', initialFilter = 'all' }: NotificationsRuntimeCenterProps) {
  const controller = useMemo(() => createNotificationsRuntimeController(sources), [sources]);
  const [snapshot, setSnapshot] = useState(() => controller.snapshot());
  const [filter, setFilter] = useState<NotificationFilter>(initialFilter);
  const [selectedId, setSelectedId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    let active = true;
    const unsubscribe = controller.subscribe((value) => { if (active) setSnapshot(value); });
    void controller.load().finally(() => { if (active) setLoading(false); });
    return () => { active = false; unsubscribe(); controller.dispose(); };
  }, [controller]);

  const visible = useMemo(() => snapshot.items.filter((item) => filter === 'all' || (filter === 'unread' ? !item.read : item.kind === filter)), [filter, snapshot.items]);
  const selected = visible.find((item) => item.id === selectedId) ?? visible[0];
  const unread = snapshot.items.filter((item) => !item.read).length;
  const pendingApprovals = snapshot.items.filter((item) => item.kind === 'approval').length;

  useEffect(() => { if (selected && selected.id !== selectedId) setSelectedId(selected.id); }, [selected, selectedId]);

  const invoke = useCallback(async (key: string, action: () => Promise<ActionResult>) => {
    setBusy(key); setNotice(undefined);
    const result = await action();
    setNotice(result.message ?? (result.status === 'resolved' ? '审批桥已确认处理。' : result.status === 'opened' ? '任务桥已确认打开。' : result.status === 'shown' ? '系统桥已确认显示通知。' : result.status));
    setBusy(undefined);
  }, []);

  const moveSelection = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? visible.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length;
    const item = visible[next];
    if (item) { setSelectedId(item.id); rowRefs.current[next]?.focus(); }
  };

  return <section className={`notifications-runtime-center ${className}`.trim()} aria-labelledby="notifications-runtime-title">
    <header className="nrc-header">
      <div><p>DESKTOP SIGNAL DESK / NOTIFY-001—016</p><h2 id="notifications-runtime-title">通知与审批中心</h2><span>聚合真实 server-request、automation 与 Runtime 错误；不生成占位通知。</span></div>
      <div className="nrc-header-actions"><button type="button" disabled={loading} onClick={() => { setLoading(true); void controller.load().finally(() => setLoading(false)); }}>{loading ? '聚合中…' : '刷新'}</button><button type="button" disabled={!unread} onClick={() => controller.markAllRead()}>全部已读</button></div>
    </header>

    <div className="nrc-capabilities" aria-label="通知来源能力">
      <CapabilityStrip label="审批" {...snapshot.capabilities.approvals} /><CapabilityStrip label="自动化" {...snapshot.capabilities.automation} />
      <CapabilityStrip label="Runtime" {...snapshot.capabilities.runtimeErrors} /><CapabilityStrip label="任务导航" {...snapshot.capabilities.taskNavigation} />
      <CapabilityStrip label="系统通知" {...snapshot.capabilities.systemNotifications} />
    </div>

    <div className="nrc-summary"><div><small>待处理审批</small><strong>{pendingApprovals}</strong></div><div><small>未读信号</small><strong>{unread}</strong></div><div><small>聚合记录</small><strong>{snapshot.items.length}</strong></div><div><small>系统通知权限</small><strong className="nrc-permission">{snapshot.systemPermission}</strong>{snapshot.systemPermission === 'default' && <button type="button" disabled={!sources.systemNotifications?.requestPermission} onClick={() => void controller.requestSystemPermission().then((permission) => setNotice(`系统通知权限：${permission}`))}>请求权限</button>}</div></div>

    <nav className="nrc-filters" aria-label="通知过滤器">{FILTERS.map((item) => <button type="button" key={item.id} className={filter === item.id ? 'is-active' : ''} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.label}<span>{item.id === 'all' ? snapshot.items.length : item.id === 'unread' ? unread : snapshot.items.filter((entry) => entry.kind === item.id).length}</span></button>)}</nav>
    {notice && <div className="nrc-notice" role="status"><span>{notice}</span><button type="button" aria-label="关闭操作结果" onClick={() => setNotice(undefined)}>×</button></div>}

    <div className="nrc-workbench">
      <div className="nrc-list" role="list" aria-label="真实通知记录">
        {visible.length ? visible.map((item, index) => <button
          type="button" role="listitem" key={item.id} ref={(element) => { rowRefs.current[index] = element; }}
          className={`nrc-item is-${item.kind} ${selected?.id === item.id ? 'is-selected' : ''} ${item.read ? 'is-read' : ''}`}
          onKeyDown={(event) => moveSelection(event, index)} onClick={() => { setSelectedId(item.id); controller.markRead(item.id, true); }}
        ><i /><div><span>{KIND_LABEL[item.kind]} · {formatTime(item.occurredAt)}</span><strong>{item.title}</strong><p>{item.summary}</p></div><em>{item.read ? '已读' : '未读'}</em></button>) : <div className="nrc-empty"><strong>没有真实记录</strong><p>{filter === 'all' ? '已接入来源没有返回通知，或所有来源均 unavailable。' : '当前过滤器没有匹配项。'}</p></div>}
      </div>
      <NotificationDetail
        item={selected}
        busy={busy}
        controller={controller}
        canResolve={snapshot.capabilities.approvals.state === 'available' && Boolean(sources.approvals?.resolve)}
        canOpenTask={snapshot.capabilities.taskNavigation.state === 'available'}
        canNotify={snapshot.capabilities.systemNotifications.state === 'available' && snapshot.systemPermission === 'granted' && Boolean(sources.systemNotifications?.show)}
        onInvoke={invoke}
      />
    </div>
  </section>;
}

function NotificationDetail({ item, busy, controller, canResolve, canOpenTask, canNotify, onInvoke }: { item?: NotificationItem; busy?: string; controller: ReturnType<typeof createNotificationsRuntimeController>; canResolve: boolean; canOpenTask: boolean; canNotify: boolean; onInvoke(key: string, action: () => Promise<ActionResult>): Promise<void> }) {
  if (!item) return <aside className="nrc-detail nrc-detail--empty"><strong>选择一个信号</strong><p>详情只显示经过安全摘要的真实来源数据。</p></aside>;
  return <aside className="nrc-detail" aria-live="polite"><header><span>{KIND_LABEL[item.kind]}</span><h3>{item.title}</h3><time>{new Date(item.occurredAt).toLocaleString()}</time></header><p className="nrc-detail-summary">{item.summary}</p><dl><div><dt>来源</dt><dd>{item.kind}</dd></div><div><dt>严重度</dt><dd>{item.severity}</dd></div><div><dt>任务目标</dt><dd>{item.threadId ? '已提供安全标识' : 'unavailable'}</dd></div>{item.approval && <><div><dt>审批类型</dt><dd>{item.approval.type}</dd></div><div><dt>风险</dt><dd>{item.approval.risk}</dd></div></>}</dl><div className="nrc-detail-actions">
    {item.kind === 'approval' && <><button type="button" disabled={!canResolve || Boolean(busy)} title={canResolve ? '通过 server-request 回调拒绝' : 'unavailable: approval resolve bridge is absent'} onClick={() => void onInvoke(`deny:${item.id}`, () => controller.resolveApproval(item.id, 'deny'))}>拒绝</button><button type="button" className="is-primary" disabled={!canResolve || Boolean(busy)} title={canResolve ? '通过 server-request 回调批准' : 'unavailable: approval resolve bridge is absent'} onClick={() => void onInvoke(`approve:${item.id}`, () => controller.resolveApproval(item.id, 'approve'))}>批准</button></>}
    <button type="button" disabled={!canOpenTask || !item.threadId || Boolean(busy)} title={canOpenTask && item.threadId ? '通过注入桥打开任务' : 'unavailable: 没有任务目标或导航桥'} onClick={() => void onInvoke(`open:${item.id}`, () => controller.openTask(item.id))}>打开任务</button>
    <button type="button" disabled={!canNotify || Boolean(busy)} title={canNotify ? '显式发送安全摘要' : 'unavailable: 系统通知权限或 show bridge 未提供'} onClick={() => void onInvoke(`notify:${item.id}`, () => controller.showSystemNotification(item.id))}>系统提醒</button>
    <button type="button" disabled={Boolean(busy)} onClick={() => controller.markRead(item.id, !item.read)}>{item.read ? '标为未读' : '标为已读'}</button>
  </div><footer>命令参数、完整用户路径、prompt、文件内容与 secret 不进入详情或系统通知。</footer></aside>;
}

export default NotificationsRuntimeCenter;
