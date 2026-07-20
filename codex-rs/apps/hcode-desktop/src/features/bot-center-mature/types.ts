export type BotPlatform = 'qq' | 'weChat' | 'feishu';
export type BotChannelStatus =
  | 'connected'
  | 'connecting'
  | 'disconnected'
  | 'disabled'
  | 'missingCredential'
  | 'pairing'
  | 'authRequired'
  | 'error'
  | 'unavailable';
export type BotSecretReferenceKind = 'envKey' | 'secretRef';
export type BotPairingStatus = 'notRequired' | 'notPaired' | 'pending' | 'paired' | 'expired' | 'failed';
export type BotAccessListKind = 'allowedUsers' | 'allowedGroups' | 'approvers' | 'admins';
export type BotApprovalMode = 'untrusted' | 'onFailure' | 'onRequest' | 'never';
export type BotQueueMode = 'sequential' | 'dropWhenBusy' | 'interrupt';
export type BotQueueItemStatus = 'queued' | 'processing' | 'waitingApproval' | 'failed';
export type BotCenterView = 'channels' | 'access' | 'sessions' | 'queue' | 'defaults';

export interface BotCapabilityAvailability {
  available: boolean;
  reason?: string;
}

export interface BotCenterCapabilities {
  read: BotCapabilityAvailability;
  channelConfig: BotCapabilityAvailability;
  channelToggle: BotCapabilityAvailability;
  credentialReference: BotCapabilityAvailability;
  pairing: BotCapabilityAvailability;
  accessControl: BotCapabilityAvailability;
  approvalRouting: BotCapabilityAvailability;
  sessionMapping: BotCapabilityAvailability;
  defaults: BotCapabilityAvailability;
  queueControl: BotCapabilityAvailability;
  reconnect: BotCapabilityAvailability;
}

export interface BotSecretReference {
  kind: BotSecretReferenceKind;
  /** Environment variable name or secret::<namespace>::<key>; never plaintext secret content. */
  reference: string;
  configured: boolean;
}

export interface BotPairingState {
  status: BotPairingStatus;
  displayCode?: string;
  verificationUrl?: string;
  expiresAt?: number;
  pairedIdentity?: string;
  error?: BotRuntimeError;
}

export interface BotRuntimeError {
  message: string;
  code?: string;
  details?: string;
  occurredAt?: number;
  retryable?: boolean;
}

export interface BotChannel {
  id: string;
  platform: BotPlatform;
  displayName: string;
  enabled: boolean;
  status: BotChannelStatus;
  accountId?: string;
  endpoint?: string;
  credential?: BotSecretReference;
  pairing: BotPairingState;
  connectedAt?: number;
  lastMessageAt?: number;
  error?: BotRuntimeError;
  readonly?: boolean;
}

export interface BotChannelDraft {
  id?: string;
  platform: BotPlatform;
  displayName: string;
  enabled: boolean;
  accountId?: string;
  endpoint?: string;
}

export interface BotAccessEntry {
  id: string;
  kind: BotAccessListKind;
  platform?: BotPlatform;
  externalId: string;
  displayName?: string;
  addedAt?: number;
  source?: 'global' | 'channel' | 'managed';
  readonly?: boolean;
}

export interface BotAccessEntryDraft {
  id?: string;
  kind: BotAccessListKind;
  platform?: BotPlatform;
  externalId: string;
  displayName?: string;
}

export interface BotApprovalRouting {
  target: 'approvers' | 'admins' | 'originator' | 'specific';
  specificUserIds: string[];
  timeoutSeconds?: number;
  fallback: 'reject' | 'keepPending';
}

export interface BotSessionMapping {
  id: string;
  platform: BotPlatform;
  conversationId: string;
  conversationName?: string;
  threadId: string;
  taskTitle?: string;
  projectId?: string;
  projectName?: string;
  workspaceRoot?: string;
  updatedAt: number;
}

export interface BotSessionMappingDraft {
  id?: string;
  platform: BotPlatform;
  conversationId: string;
  threadId: string;
  workspaceRoot?: string;
}

export interface BotDefaults {
  enabled: boolean;
  defaultModel?: string;
  defaultWorkspace?: string;
  approvalMode: BotApprovalMode;
  queueMode: BotQueueMode;
  maxSteps?: number;
  debounceMs?: number;
}

export interface BotQueueItem {
  id: string;
  platform: BotPlatform;
  conversationId: string;
  senderId?: string;
  summary: string;
  status: BotQueueItemStatus;
  enqueuedAt: number;
  startedAt?: number;
  threadId?: string;
  error?: BotRuntimeError;
}

export interface BotQueueState {
  paused: boolean;
  activeCount: number;
  queuedCount: number;
  failedCount: number;
  items: BotQueueItem[];
}

export interface BotValidationIssue {
  platform?: BotPlatform;
  field: string;
  message: string;
}

export interface BotCenterSnapshot {
  channels: BotChannel[];
  accessEntries: BotAccessEntry[];
  approvalRouting: BotApprovalRouting;
  sessionMappings: BotSessionMapping[];
  defaults: BotDefaults;
  queue: BotQueueState;
  capabilities: BotCenterCapabilities;
  issues: BotValidationIssue[];
  refreshedAt?: number;
}

/** Runtime boundary. Status, mappings and queue entries must be observed, never inferred by the UI. */
export interface BotCenterController {
  load(signal?: AbortSignal): Promise<BotCenterSnapshot>;
  saveChannel?(draft: BotChannelDraft): Promise<BotChannel>;
  setChannelEnabled?(channelId: string, enabled: boolean): Promise<void>;
  saveCredentialReference?(channelId: string, reference: BotSecretReference): Promise<void>;
  startPairing?(channelId: string): Promise<BotPairingState>;
  cancelPairing?(channelId: string): Promise<void>;
  reconnect?(channelId: string): Promise<void>;
  saveAccessEntry?(draft: BotAccessEntryDraft): Promise<BotAccessEntry>;
  removeAccessEntry?(entryId: string): Promise<void>;
  saveApprovalRouting?(routing: BotApprovalRouting): Promise<void>;
  saveSessionMapping?(draft: BotSessionMappingDraft): Promise<BotSessionMapping>;
  removeSessionMapping?(mappingId: string): Promise<void>;
  saveDefaults?(defaults: BotDefaults): Promise<void>;
  retryQueueItem?(itemId: string): Promise<void>;
  cancelQueueItem?(itemId: string): Promise<void>;
  setQueuePaused?(paused: boolean): Promise<void>;
}

export interface BotCenterMatureProps {
  controller: BotCenterController;
  initialView?: BotCenterView;
  onClose?: () => void;
}
