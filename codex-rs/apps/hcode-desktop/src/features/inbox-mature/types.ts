export type InboxItemKind = 'approval' | 'failedTask' | 'inputRequired' | 'completed';
export type InboxItemState = 'unread' | 'read' | 'resolved' | 'archived';
export type InboxPriority = 'urgent' | 'normal' | 'low';
export type InboxFilterKind = InboxItemKind | 'all';
export type InboxBulkAction = 'markRead' | 'markUnread' | 'archive' | 'resolve';
export type InboxItemAction =
  | 'approve'
  | 'reject'
  | 'submitInput'
  | 'retry'
  | 'cancel'
  | 'markRead'
  | 'markUnread'
  | 'archive'
  | 'resolve';

export interface InboxCapabilityAvailability {
  available: boolean;
  reason?: string;
}

export interface InboxCapabilities {
  list: InboxCapabilityAvailability;
  approve: InboxCapabilityAvailability;
  reject: InboxCapabilityAvailability;
  submitInput: InboxCapabilityAvailability;
  retry: InboxCapabilityAvailability;
  cancel: InboxCapabilityAvailability;
  bulk: InboxCapabilityAvailability;
  navigate: InboxCapabilityAvailability;
  desktopNotifications: InboxCapabilityAvailability;
}

export interface InboxActionDescriptor {
  action: InboxItemAction;
  label: string;
  destructive?: boolean;
  requiresText?: boolean;
  placeholder?: string;
  disabledReason?: string;
}

export interface InboxRuntimeError {
  message: string;
  code?: string;
  details?: string;
  retryable?: boolean;
}

export interface InboxItem {
  id: string;
  kind: InboxItemKind;
  state: InboxItemState;
  priority: InboxPriority;
  title: string;
  summary?: string;
  body?: string;
  projectId?: string;
  projectName?: string;
  taskId?: string;
  taskTitle?: string;
  threadId?: string;
  turnId?: string;
  createdAt: number;
  updatedAt?: number;
  resolvedAt?: number;
  actions: InboxActionDescriptor[];
  runtimeError?: InboxRuntimeError;
  metadata?: Record<string, string>;
}

export interface InboxQuery {
  kind: InboxFilterKind;
  state: InboxItemState | 'all';
  search?: string;
}

export interface DesktopNotificationPreferences {
  enabled: boolean;
  approvals: boolean;
  failedTasks: boolean;
  inputRequired: boolean;
  completed: boolean;
  sound: boolean;
  onlyWhenUnfocused: boolean;
}

export interface InboxSnapshot {
  items: InboxItem[];
  capabilities: InboxCapabilities;
  notificationPreferences?: DesktopNotificationPreferences;
  refreshedAt?: number;
}

export interface InboxActionInput {
  action: InboxItemAction;
  text?: string;
}

/** Runtime boundary. Implementations must return observed events and never synthesize notifications. */
export interface InboxController {
  load(query: InboxQuery, signal?: AbortSignal): Promise<InboxSnapshot>;
  act?(itemId: string, input: InboxActionInput): Promise<void>;
  bulkAct?(itemIds: string[], action: InboxBulkAction): Promise<void>;
  navigate?(item: InboxItem): Promise<void> | void;
  updateNotificationPreferences?(
    preferences: DesktopNotificationPreferences,
  ): Promise<DesktopNotificationPreferences>;
}

export interface InboxMatureProps {
  controller: InboxController;
  initialKind?: InboxFilterKind;
  onClose?: () => void;
}
