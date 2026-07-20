import { safeCommandSummary, safeIdentifier, safePathSummary, safeSummary } from './security';
import type {
  ApprovalRecord,
  AutomationEventRecord,
  CapabilityStatus,
  NotificationCenterSnapshot,
  NotificationItem,
  NotificationSources,
  NotificationsRuntimeController,
  RuntimeErrorRecord,
  SourceSnapshot,
} from './types';

const unavailable = (reason: string): CapabilityStatus => ({ state: 'unavailable', reason });
const MAX_ITEMS = 200;

function emptySnapshot(): NotificationCenterSnapshot {
  return {
    items: [],
    capabilities: {
      approvals: unavailable('unavailable: server-request approval source was not injected'),
      automation: unavailable('unavailable: automation event source was not injected'),
      runtimeErrors: unavailable('unavailable: runtime error source was not injected'),
      taskNavigation: unavailable('unavailable: task navigation bridge was not injected'),
      systemNotifications: unavailable('unavailable: Electron notification bridge was not injected'),
    },
    systemPermission: 'unavailable',
    observedAt: Date.now(),
  };
}

function normalizeTime(value: number): number | null {
  return Number.isFinite(value) && value > 0 && value <= Date.now() + 60_000 ? value : null;
}

function approvalItem(record: ApprovalRecord, read: boolean): NotificationItem | null {
  const occurredAt = normalizeTime(record.occurredAt);
  if (!occurredAt || typeof record.id !== 'string' || !record.id || typeof record.title !== 'string') return null;
  const id = `approval:${safeIdentifier(record.id, 'unknown')}`;
  const fragments = [safeCommandSummary(record.command), safePathSummary(record.path), safeSummary(record.detail, '', 120)].filter(Boolean);
  return {
    id,
    sourceId: safeIdentifier(record.id, 'unknown'),
    kind: 'approval',
    severity: record.risk === 'high' ? 'critical' : record.risk === 'medium' ? 'warning' : 'info',
    occurredAt,
    title: safeSummary(record.title, '审批请求', 100),
    summary: fragments.join(' · ') || '审批详情未提供安全摘要',
    threadId: typeof record.threadId === 'string' ? safeIdentifier(record.threadId, '') || null : null,
    read,
    approval: { risk: record.risk ?? 'unknown', type: safeSummary(record.approvalType, '操作审批', 48) },
  };
}

function automationItem(record: AutomationEventRecord, read: boolean): NotificationItem | null {
  const occurredAt = normalizeTime(record.occurredAt);
  if (!occurredAt || typeof record.id !== 'string' || !record.id || typeof record.title !== 'string') return null;
  return {
    id: `automation:${safeIdentifier(record.id, 'unknown')}`,
    sourceId: safeIdentifier(record.id, 'unknown'),
    kind: 'automation',
    severity: record.requiresAttention ? 'warning' : 'info',
    occurredAt,
    title: safeSummary(record.title, '自动化事件', 100),
    summary: safeSummary(record.detail, safeSummary(record.eventType, 'automation event', 80)),
    threadId: typeof record.threadId === 'string' ? safeIdentifier(record.threadId, '') || null : null,
    read,
  };
}

function runtimeErrorItem(record: RuntimeErrorRecord, read: boolean): NotificationItem | null {
  const occurredAt = normalizeTime(record.occurredAt);
  if (!occurredAt || typeof record.id !== 'string' || !record.id || typeof record.title !== 'string') return null;
  return {
    id: `runtime-error:${safeIdentifier(record.id, 'unknown')}`,
    sourceId: safeIdentifier(record.id, 'unknown'),
    kind: 'runtime-error',
    severity: record.severity ?? 'error',
    occurredAt,
    title: safeSummary(record.title, 'Runtime 错误', 100),
    summary: [safeSummary(record.component, '', 40), safeSummary(record.code, '', 40), safeSummary(record.detail, '', 120)].filter(Boolean).join(' · ') || '错误正文未提供安全摘要',
    threadId: typeof record.threadId === 'string' ? safeIdentifier(record.threadId, '') || null : null,
    read,
  };
}

async function loadSource<T>(source: { load(): Promise<SourceSnapshot<T>> } | undefined, reason: string): Promise<SourceSnapshot<T>> {
  if (!source) return { capability: unavailable(reason), records: [] };
  try {
    const result = await source.load();
    if (!result || !result.capability || !['available', 'unavailable', 'error'].includes(result.capability.state) || !Array.isArray(result.records)) {
      return { capability: { state: 'error', reason: 'Source returned an invalid capability snapshot' }, records: [] };
    }
    return result.capability.state === 'available' ? result : { ...result, records: [] };
  } catch {
    return { capability: { state: 'error', reason: 'Source load failed without exposing error details' }, records: [] };
  }
}

export function createNotificationsRuntimeController(sources: NotificationSources): NotificationsRuntimeController {
  let current = emptySnapshot();
  const listeners = new Set<(snapshot: NotificationCenterSnapshot) => void>();
  const readIds = new Set<string>();
  const resolvedApprovalIds = new Set<string>();
  const rawApprovalIds = new Map<string, string>();
  const rawThreadIds = new Map<string, string>();
  const sourceUnsubscribers: Array<() => void> = [];
  let disposed = false;
  let refreshSequence = 0;

  const emit = () => listeners.forEach((listener) => listener(current));

  const load = async (): Promise<NotificationCenterSnapshot> => {
    const sequence = ++refreshSequence;
    const [approvals, automation, runtimeErrors, permission] = await Promise.all([
      loadSource(sources.approvals, 'unavailable: server-request approval source was not injected'),
      loadSource(sources.automation, 'unavailable: automation event source was not injected'),
      loadSource(sources.runtimeErrors, 'unavailable: runtime error source was not injected'),
      sources.systemNotifications?.permission().catch(() => 'unavailable' as const) ?? Promise.resolve('unavailable' as const),
    ]);
    if (disposed || sequence !== refreshSequence) return current;
    rawApprovalIds.clear();
    rawThreadIds.clear();
    const approvalItems = approvals.records.filter((record) => !resolvedApprovalIds.has(record.id)).flatMap((record) => {
      const item = approvalItem(record, readIds.has(`approval:${safeIdentifier(record.id, 'unknown')}`));
      if (!item) return [];
      rawApprovalIds.set(item.id, record.id);
      if (typeof record.threadId === 'string' && record.threadId) rawThreadIds.set(item.id, record.threadId);
      return [item];
    });
    const automationItems = automation.records.flatMap((record) => {
      const item = automationItem(record, readIds.has(`automation:${safeIdentifier(record.id, 'unknown')}`));
      if (item && typeof record.threadId === 'string' && record.threadId) rawThreadIds.set(item.id, record.threadId);
      return item ? [item] : [];
    });
    const runtimeErrorItems = runtimeErrors.records.flatMap((record) => {
      const item = runtimeErrorItem(record, readIds.has(`runtime-error:${safeIdentifier(record.id, 'unknown')}`));
      if (item && typeof record.threadId === 'string' && record.threadId) rawThreadIds.set(item.id, record.threadId);
      return item ? [item] : [];
    });
    const normalizedItems = [...approvalItems, ...automationItems, ...runtimeErrorItems];
    const items = [...new Map(normalizedItems.map((item) => [item.id, item])).values()]
      .sort((left, right) => right.occurredAt - left.occurredAt)
      .slice(0, MAX_ITEMS);
    current = {
      items,
      capabilities: {
        approvals: approvals.capability,
        automation: automation.capability,
        runtimeErrors: runtimeErrors.capability,
        taskNavigation: sources.tasks ? { state: 'available' } : unavailable('unavailable: task navigation bridge was not injected'),
        systemNotifications: !sources.systemNotifications
          ? unavailable('unavailable: Electron notification bridge was not injected')
          : permission === 'unavailable'
            ? unavailable('unavailable: Electron notification permission could not be observed')
            : { state: 'available' },
      },
      systemPermission: permission,
      observedAt: Date.now(),
    };
    emit();
    return current;
  };

  for (const source of [sources.approvals, sources.automation, sources.runtimeErrors]) {
    if (source?.subscribe) sourceUnsubscribers.push(source.subscribe(() => { void load(); }));
  }

  return {
    load,
    snapshot: () => current,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    markRead(id, read) {
      if (read) readIds.add(id); else readIds.delete(id);
      current = { ...current, items: current.items.map((item) => item.id === id ? { ...item, read } : item) };
      emit();
    },
    markAllRead() {
      current.items.forEach((item) => readIds.add(item.id));
      current = { ...current, items: current.items.map((item) => ({ ...item, read: true })) };
      emit();
    },
    async resolveApproval(id, decision) {
      const item = current.items.find((candidate) => candidate.id === id && candidate.kind === 'approval');
      const rawId = rawApprovalIds.get(id);
      if (!item || !rawId || !sources.approvals?.resolve) return { status: 'unavailable', message: 'unavailable: approval response bridge is absent' };
      try {
        const result = await sources.approvals.resolve(rawId, decision);
        if (result.status === 'resolved') { resolvedApprovalIds.add(rawId); await load(); }
        return { ...result, message: result.message ? safeSummary(result.message) : undefined };
      } catch {
        return { status: 'error', message: '审批桥调用失败；未假定请求已处理' };
      }
    },
    async openTask(id) {
      const item = current.items.find((candidate) => candidate.id === id);
      const rawThreadId = rawThreadIds.get(id);
      if (!item?.threadId || !rawThreadId || !sources.tasks) return { status: 'unavailable', message: 'unavailable: item has no safe task target or navigation bridge' };
      try {
        const result = await sources.tasks.openTask(rawThreadId);
        return { ...result, message: result.message ? safeSummary(result.message) : undefined };
      } catch {
        return { status: 'error', message: '任务导航失败；未假定任务已打开' };
      }
    },
    async requestSystemPermission() {
      if (!sources.systemNotifications?.requestPermission) return 'unavailable';
      try {
        const permission = await sources.systemNotifications.requestPermission();
        current = {
          ...current,
          systemPermission: permission,
          capabilities: {
            ...current.capabilities,
            systemNotifications: permission === 'unavailable'
              ? unavailable('unavailable: Electron notification permission could not be observed')
              : { state: 'available' },
          },
        };
        emit();
        return permission;
      } catch {
        current = {
          ...current,
          systemPermission: 'unavailable',
          capabilities: { ...current.capabilities, systemNotifications: unavailable('unavailable: Electron notification permission request failed') },
        };
        emit();
        return 'unavailable';
      }
    },
    async showSystemNotification(id) {
      const item = current.items.find((candidate) => candidate.id === id);
      if (!item || current.systemPermission !== 'granted' || !sources.systemNotifications?.show) {
        return { status: 'unavailable', message: 'unavailable: system notification permission or bridge is absent' };
      }
      try {
        const result = await sources.systemNotifications.show({ title: item.title, body: item.summary, tag: item.id });
        return { ...result, message: result.message ? safeSummary(result.message) : undefined };
      } catch {
        return { status: 'error', message: '系统通知调用失败；未假定通知已发送' };
      }
    },
    dispose() { disposed = true; sourceUnsubscribers.splice(0).forEach((unsubscribe) => unsubscribe()); listeners.clear(); },
  };
}
