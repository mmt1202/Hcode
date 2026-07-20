export type BotPlatform = 'qq' | 'weChat' | 'feishu';
export type BotReadiness =
  | 'missingConfig'
  | 'disabled'
  | 'missingCredential'
  | 'missingEndpoint'
  | 'invalidConfig'
  | 'unconnected'
  | 'ready';

export interface BotConnectionStatus {
  platform: string;
  label: string;
  enabled: boolean;
  configured: boolean;
  credentialConfigured: boolean;
  endpoint: string | null;
  accountId: string | null;
  readiness: BotReadiness;
}

export interface BotStatus {
  exists: boolean;
  enabled: boolean;
  valid: boolean;
  controlServiceUrl: string | null;
  defaultWorkspace: string | null;
  connectionCount: number;
  readyCount: number;
  connections: BotConnectionStatus[];
  issues: Array<{ platform: string | null; field: string; message: string }>;
}

export interface ChannelDraft {
  platform: BotPlatform;
  enabled: boolean;
  accountId: string;
  endpoint: string;
  secretRef: string;
}

export type ScheduleFrequency = 'once' | 'hourly' | 'daily' | 'weekly';
export type RunStatus = 'idle' | 'running' | 'succeeded' | 'failed';

export interface AutomationSchedule {
  id: string;
  name: string;
  prompt: string;
  frequency: ScheduleFrequency;
  runAt: string;
  weekday: number;
  enabled: boolean;
  workspace: string;
  threadId: string | null;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastStatus: RunStatus;
  lastError: string | null;
  notificationEnabled: boolean;
  notificationStatus: 'disabled' | 'pending' | 'delivered' | 'failed';
}

export interface SessionMapping {
  platform: BotPlatform;
  conversationId: string;
  threadId: string;
  updatedAt: string;
}

export interface AutomationMetadata {
  schedules: AutomationSchedule[];
  sessions: SessionMapping[];
}

export interface AutomationSnapshot {
  configToml: string;
  channels: ChannelDraft[];
  status: BotStatus;
  metadata: AutomationMetadata;
}
