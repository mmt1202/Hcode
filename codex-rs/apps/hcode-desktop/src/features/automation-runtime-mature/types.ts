export type AutomationRequest = (method: string, params: Record<string, unknown>) => Promise<unknown>;

export type RuntimeAvailability = 'ready' | 'unavailable' | 'error';

export interface AutomationEvent {
  eventId: string;
  jobId: string;
  kind: string;
  occurredAt: number;
  threadId: string | null;
  detail: string;
}

export interface AutomationRecoveryAction {
  jobId: string;
  action: 'runCatchUp' | 'skipMissed' | string;
}

export interface AutomationRuntimeState {
  availability: RuntimeAvailability;
  backgroundPolicy: 'stopWhenClientDisconnects' | 'continueWhileAppServerRuns' | null;
  clientConnected: boolean | null;
  jobCount: number | null;
  pendingRecoveryCount: number | null;
  notificationPendingCount: number | null;
  recovered: AutomationRecoveryAction[];
  events: AutomationEvent[];
  error: string | null;
}

export interface BotConnection {
  platform: string;
  label: string;
  enabled: boolean;
  configured: boolean;
  credentialConfigured: boolean;
  endpoint: string | null;
  accountId: string | null;
  readiness: string;
}

export interface BotRuntimeStatus {
  availability: RuntimeAvailability;
  exists: boolean | null;
  enabled: boolean | null;
  valid: boolean | null;
  connections: BotConnection[];
  issues: Array<{ platform: string | null; field: string; message: string }>;
  error: string | null;
}

export interface ApprovalRequest {
  id: string;
  title: string;
  detail: string;
  requestedAt: number;
  threadId?: string | null;
}

export interface ApprovalQueueBridge {
  listPending(): readonly ApprovalRequest[];
  resolve(id: string, decision: 'approve' | 'deny'): Promise<void>;
}

export interface AutomationRuntimeSnapshot {
  automation: AutomationRuntimeState;
  bot: BotRuntimeStatus;
  approvals: readonly ApprovalRequest[] | null;
}

export interface AutomationActionResult {
  availability: RuntimeAvailability;
  message: string;
}
