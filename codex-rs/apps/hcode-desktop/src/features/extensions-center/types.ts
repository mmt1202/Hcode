import type { ReactNode } from 'react';

export type ExtensionKind = 'mcp' | 'skill' | 'plugin' | 'memory';
export type ExtensionStatus = 'enabled' | 'disabled' | 'connecting' | 'auth-required' | 'error';
export type ExtensionSource = 'builtin' | 'installed' | 'marketplace' | 'workspace' | 'plugin';
export type ExtensionsCenterSection = ExtensionKind | 'knowledge' | 'docs' | 'access' | 'audit';

export interface RuntimeCapabilityAvailability {
  available: boolean;
  reason?: string;
}

export interface ExtensionCapability {
  id: string;
  name: string;
  description?: string;
  selected?: boolean;
}

export interface ExtensionRecord {
  id: string;
  kind: ExtensionKind;
  name: string;
  description: string;
  version?: string;
  author?: string;
  source: ExtensionSource;
  status: ExtensionStatus;
  installed: boolean;
  readonly?: boolean;
  icon?: ReactNode;
  homepage?: string;
  location?: string;
  error?: string;
  oauthProvider?: string;
  capabilities?: ExtensionCapability[];
  metadata?: Record<string, string>;
}

export interface MemoryEntry {
  id: string;
  title: string;
  content: string;
  scope: 'global' | 'workspace' | 'thread';
  enabled: boolean;
  updatedAt: number;
  source?: string;
}

export interface ExtensionQuery {
  kind?: ExtensionKind;
  search?: string;
  installed?: boolean;
}

export interface InstallExtensionInput {
  kind: Exclude<ExtensionKind, 'memory'>;
  source: string;
  name?: string;
}

export interface SaveMemoryInput {
  id?: string;
  title: string;
  content: string;
  scope: MemoryEntry['scope'];
  enabled: boolean;
}

export interface KnowledgeCitation {
  id: string;
  title: string;
  source: string;
  uri?: string;
  sourceVersion?: string;
  excerpt?: string;
  startLine?: number;
  endLine?: number;
  retrievedAt?: number;
  injectedCharacters?: number;
  injectionLimitCharacters?: number;
  truncated?: boolean;
}

export interface KnowledgeCitationsProps {
  citations: KnowledgeCitation[];
  emptyLabel?: string;
  onOpenExternal?: (url: string) => void;
}

export type DocsUpdateStatus = 'current' | 'updateAvailable' | 'syncing' | 'error' | 'unavailable';

export interface DocsSourceStatus {
  id: string;
  name: string;
  sourceUrl?: string;
  sourceVersion?: string;
  availableVersion?: string;
  indexedAt?: number;
  status: DocsUpdateStatus;
  supportsIncrementalUpdate: boolean;
  error?: string;
}

export type ControlCapabilityKind = 'browser' | 'computerUse';
export type ControlCapabilityStatus =
  | 'available'
  | 'disabled'
  | 'permissionRequired'
  | 'denied'
  | 'unavailable'
  | 'error';

export interface ControlPermission {
  id: string;
  label: string;
  status: 'granted' | 'required' | 'denied' | 'unavailable';
  reason?: string;
}

export interface ControlCapabilityRecord {
  kind: ControlCapabilityKind;
  name: string;
  description?: string;
  enabled: boolean;
  status: ControlCapabilityStatus;
  platform?: string;
  permissions: ControlPermission[];
  lastCheckedAt?: number;
  reason?: string;
}

export type ExtensionAuditAction =
  | 'install'
  | 'authenticate'
  | 'invoke'
  | 'update'
  | 'enable'
  | 'disable'
  | 'uninstall';

export interface ExtensionAuditEvent {
  id: string;
  extensionId: string;
  extensionName: string;
  extensionKind: Exclude<ExtensionKind, 'memory'>;
  action: ExtensionAuditAction;
  status: 'pending' | 'success' | 'failure';
  occurredAt: number;
  actor?: string;
  target?: string;
  requestId?: string;
  message?: string;
}

export type ExtensionOperationsCapability =
  | 'knowledgeCitations'
  | 'docsStatus'
  | 'docsUpdate'
  | 'controlCapabilities'
  | 'controlConfigure'
  | 'controlPermission'
  | 'audit';

export interface ExtensionOperationsSnapshot {
  capabilities: Record<ExtensionOperationsCapability, RuntimeCapabilityAvailability>;
  citations: KnowledgeCitation[];
  docsSources: DocsSourceStatus[];
  controlCapabilities: ControlCapabilityRecord[];
  auditEvents: ExtensionAuditEvent[];
  refreshedAt?: number;
}

/**
 * Runtime boundary for the extensions center. Every mutation and read is delegated
 * to this interface so the feature never invents client-side extension state.
 */
export interface ExtensionsCenterController {
  list(query?: ExtensionQuery): Promise<ExtensionRecord[]>;
  get(id: string): Promise<ExtensionRecord>;
  install(input: InstallExtensionInput): Promise<ExtensionRecord>;
  uninstall(id: string): Promise<void>;
  setEnabled(id: string, enabled: boolean): Promise<ExtensionRecord>;
  retry(id: string): Promise<ExtensionRecord>;
  startOAuth(id: string): Promise<ExtensionRecord>;
  listMemories(): Promise<MemoryEntry[]>;
  saveMemory(input: SaveMemoryInput): Promise<MemoryEntry>;
  deleteMemory(id: string): Promise<void>;
  setMemoryEnabled(id: string, enabled: boolean): Promise<MemoryEntry>;
  getComposerSkillSelection(): Promise<string[]>;
  setComposerSkillSelection(skillIds: string[]): Promise<void>;
  loadOperations?(signal?: AbortSignal): Promise<ExtensionOperationsSnapshot>;
  updateDocsSource?(id: string): Promise<DocsSourceStatus>;
  setControlCapabilityEnabled?(kind: ControlCapabilityKind, enabled: boolean): Promise<ControlCapabilityRecord>;
  requestControlPermission?(kind: ControlCapabilityKind, permissionId: string): Promise<ControlCapabilityRecord>;
}

export interface ExtensionsCenterProps {
  controller: ExtensionsCenterController;
  initialKind?: ExtensionKind;
  initialSection?: ExtensionsCenterSection;
  onClose?: () => void;
  onOpenExternal?: (url: string) => void;
}
