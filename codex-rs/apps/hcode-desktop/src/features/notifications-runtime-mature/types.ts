export type NotificationKind = 'approval' | 'automation' | 'runtime-error';
export type NotificationSeverity = 'info' | 'warning' | 'error' | 'critical';
export type NotificationFilter = 'all' | NotificationKind | 'unread';
export type CapabilityState = 'available' | 'unavailable' | 'error';

export interface CapabilityStatus {
  state: CapabilityState;
  reason?: string;
}

export interface SourceRecord {
  id: string;
  occurredAt: number;
  title: string;
  detail?: string;
  threadId?: string | null;
}

export interface ApprovalRecord extends SourceRecord {
  approvalType?: string;
  command?: string;
  path?: string;
  risk?: 'low' | 'medium' | 'high' | 'unknown';
}

export interface AutomationEventRecord extends SourceRecord {
  eventType: string;
  jobId?: string | null;
  requiresAttention?: boolean;
}

export interface RuntimeErrorRecord extends SourceRecord {
  component?: string;
  code?: string;
  retryable?: boolean;
  severity?: 'warning' | 'error' | 'critical';
}

export interface SourceSnapshot<T> {
  capability: CapabilityStatus;
  records: readonly T[];
}

export interface ActionResult {
  status: 'resolved' | 'opened' | 'shown' | 'unavailable' | 'error';
  message?: string;
}

export interface ApprovalSource {
  load(): Promise<SourceSnapshot<ApprovalRecord>>;
  subscribe?(listener: () => void): () => void;
  resolve?(id: string, decision: 'approve' | 'deny'): Promise<ActionResult>;
}

export interface AutomationEventSource {
  load(): Promise<SourceSnapshot<AutomationEventRecord>>;
  subscribe?(listener: () => void): () => void;
}

export interface RuntimeErrorSource {
  load(): Promise<SourceSnapshot<RuntimeErrorRecord>>;
  subscribe?(listener: () => void): () => void;
}

export interface TaskNavigationBridge {
  openTask(threadId: string): Promise<ActionResult>;
}

export type SystemNotificationPermission = 'granted' | 'denied' | 'default' | 'unavailable';

export interface SystemNotificationBridge {
  permission(): Promise<SystemNotificationPermission>;
  requestPermission?(): Promise<SystemNotificationPermission>;
  show?(notification: { title: string; body: string; tag: string }): Promise<ActionResult>;
}

export interface NotificationSources {
  approvals?: ApprovalSource;
  automation?: AutomationEventSource;
  runtimeErrors?: RuntimeErrorSource;
  tasks?: TaskNavigationBridge;
  systemNotifications?: SystemNotificationBridge;
}

export interface NotificationItem {
  id: string;
  sourceId: string;
  kind: NotificationKind;
  severity: NotificationSeverity;
  occurredAt: number;
  title: string;
  summary: string;
  threadId: string | null;
  read: boolean;
  approval?: { risk: 'low' | 'medium' | 'high' | 'unknown'; type: string };
}

export interface NotificationCenterSnapshot {
  items: readonly NotificationItem[];
  capabilities: {
    approvals: CapabilityStatus;
    automation: CapabilityStatus;
    runtimeErrors: CapabilityStatus;
    taskNavigation: CapabilityStatus;
    systemNotifications: CapabilityStatus;
  };
  systemPermission: SystemNotificationPermission;
  observedAt: number;
}

export interface NotificationsRuntimeController {
  load(): Promise<NotificationCenterSnapshot>;
  snapshot(): NotificationCenterSnapshot;
  subscribe(listener: (snapshot: NotificationCenterSnapshot) => void): () => void;
  markRead(id: string, read: boolean): void;
  markAllRead(): void;
  resolveApproval(id: string, decision: 'approve' | 'deny'): Promise<ActionResult>;
  openTask(id: string): Promise<ActionResult>;
  requestSystemPermission(): Promise<SystemNotificationPermission>;
  showSystemNotification(id: string): Promise<ActionResult>;
  dispose(): void;
}

export interface NotificationsRuntimeCenterProps {
  sources: NotificationSources;
  className?: string;
  initialFilter?: NotificationFilter;
}
