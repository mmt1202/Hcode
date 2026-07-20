export type McpTransport = 'stdio' | 'streamableHttp' | 'sse';
export type McpConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'disconnected'
  | 'disabled'
  | 'authRequired'
  | 'error';

export type McpOAuthStatus = 'notRequired' | 'signedOut' | 'authorizing' | 'authorized' | 'expired';

export type McpCapabilityName =
  | 'list'
  | 'create'
  | 'update'
  | 'remove'
  | 'toggle'
  | 'reconnect'
  | 'oauthStart'
  | 'oauthCallback';

export interface McpToolCapability {
  name: string;
  title?: string;
  description?: string;
  enabled?: boolean;
}

export interface McpServerRecord {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  status: McpConnectionStatus;
  transport: McpTransport;
  command?: string;
  args?: string[];
  url?: string;
  cwd?: string;
  environmentKeys?: string[];
  tools: McpToolCapability[];
  oauthStatus: McpOAuthStatus;
  oauthProvider?: string;
  error?: McpRuntimeError;
  lastConnectedAt?: number;
  source?: 'global' | 'workspace' | 'plugin' | 'managed';
  readonly?: boolean;
}

export interface McpRuntimeError {
  message: string;
  code?: string;
  details?: string;
  occurredAt?: number;
  retryable?: boolean;
}

export interface McpServerDraft {
  id?: string;
  name: string;
  description?: string;
  enabled: boolean;
  transport: McpTransport;
  command?: string;
  args?: string[];
  url?: string;
  cwd?: string;
  environment?: Record<string, string>;
  source?: 'global' | 'workspace';
}

export interface McpCapabilityAvailability {
  available: boolean;
  reason?: string;
}

export type McpCenterCapabilities = Record<McpCapabilityName, McpCapabilityAvailability>;

export interface McpCenterSnapshot {
  servers: McpServerRecord[];
  capabilities: McpCenterCapabilities;
  refreshedAt?: number;
}

export interface McpOAuthAuthorization {
  serverId: string;
  authorizationUrl: string;
  callbackUri?: string;
  state?: string;
  expiresAt?: number;
}

export interface McpOAuthCallback {
  serverId: string;
  code?: string;
  state?: string;
  error?: string;
  errorDescription?: string;
}

/** Runtime boundary. Implementations must return observed state and must never synthesize servers. */
export interface McpCenterController {
  load(signal?: AbortSignal): Promise<McpCenterSnapshot>;
  create?(draft: McpServerDraft): Promise<McpServerRecord>;
  update?(id: string, draft: McpServerDraft): Promise<McpServerRecord>;
  remove?(id: string): Promise<void>;
  setEnabled?(id: string, enabled: boolean): Promise<McpServerRecord>;
  reconnect?(id: string): Promise<McpServerRecord>;
  startOAuth?(id: string): Promise<McpOAuthAuthorization>;
  completeOAuth?(callback: McpOAuthCallback): Promise<McpServerRecord>;
}

export interface McpCenterProps {
  controller: McpCenterController;
  oauthCallback?: McpOAuthCallback;
  onOpenExternal?: (url: string) => void;
  onClose?: () => void;
}
