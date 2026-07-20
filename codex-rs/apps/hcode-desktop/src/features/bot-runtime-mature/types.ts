export type BotRequest = (method: string, params: Record<string, unknown>) => Promise<unknown>;
export type BotPlatform = 'qq' | 'weChat' | 'feishu';
export type BotReadiness = 'missingConfig' | 'disabled' | 'missingCredential' | 'missingEndpoint' | 'invalidConfig' | 'providerUnavailable' | 'ready' | 'notConfigured';
export type CredentialReference = { kind: 'envKey' | 'secretRef'; value: string } | null;
export interface BotConnectionDraft { platform: BotPlatform; enabled: boolean; credential: CredentialReference; accountId: string; endpoint: string; }
export interface BotPolicy { enabled: boolean; pairingRequired: boolean; controlServiceUrl: string; defaultWorkspace: string; allowedUsers: string[]; allowedGroups: string[]; approvers: string[]; admins: string[]; connections: BotConnectionDraft[]; }
export interface BotConnectionStatus { platform: string; label: string; enabled: boolean; configured: boolean; credentialConfigured: boolean; endpoint: string | null; accountId: string | null; readiness: BotReadiness; failureReason: string; connected: false; sent: false; }
export interface BotEvent { eventId: string; jobId: string; kind: string; occurredAt: number; threadId: string | null; detail: string; failed: boolean; }
export interface BotRuntimeSnapshot { phase: 'idle' | 'loading' | 'ready' | 'error'; policy: BotPolicy; configExists: boolean; configValid: boolean; connections: BotConnectionStatus[]; events: BotEvent[]; automation: { clientConnected: boolean; jobCount: number; pendingRecoveryCount: number; notificationPendingCount: number }; issues: string[]; error: string | null; }
export interface BotActionResult { availability: 'ready' | 'unavailable' | 'error'; message: string; }
export interface BotRuntimeController { load(): Promise<void>; save(policy: BotPolicy): Promise<BotActionResult>; subscribe(listener: () => void): () => void; getSnapshot(): BotRuntimeSnapshot; }
