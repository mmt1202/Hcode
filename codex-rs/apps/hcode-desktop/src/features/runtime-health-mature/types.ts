export type RuntimeHealthLevel = 'healthy' | 'degraded' | 'unhealthy' | 'unknown' | 'unavailable';
export type RuntimeConnectionState =
  | 'connected'
  | 'connecting'
  | 'reconnecting'
  | 'disconnected'
  | 'error'
  | 'unavailable';
export type RuntimeComponentKind = 'client' | 'appServer' | 'core' | 'execServer' | 'extensionHost';
export type RuntimeVersionMatch = 'exact' | 'compatible' | 'mismatch' | 'unknown' | 'unavailable';
export type RuntimeLogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';
export type EnvironmentCapabilityStatus = 'available' | 'degraded' | 'unavailable' | 'unknown';
export type DiagnosticBundlePhase = 'idle' | 'collecting' | 'cancelling' | 'ready' | 'error' | 'unavailable';

export type RuntimeHealthCapabilityName =
  | 'refresh'
  | 'reconnect'
  | 'restartComponent'
  | 'runRecoveryAction'
  | 'loadLogs'
  | 'copyLogs'
  | 'exportLogs'
  | 'openDataDirectory'
  | 'revealLogFile'
  | 'generateDiagnosticBundle'
  | 'cancelDiagnosticBundle'
  | 'revealDiagnosticBundle';

export interface RuntimeCapabilityAvailability {
  available: boolean;
  reason?: string;
}

export type RuntimeHealthCapabilities = Record<
  RuntimeHealthCapabilityName,
  RuntimeCapabilityAvailability
>;

export interface RuntimeProcessInfo {
  pid?: number;
  parentPid?: number;
  startedAt?: number;
  uptimeSeconds?: number;
  executablePath?: string;
  workingDirectory?: string;
  platform?: string;
  architecture?: string;
  cpuPercent?: number;
  residentMemoryBytes?: number;
  threadCount?: number;
}

export interface RuntimeComponentHealth {
  id: string;
  kind: RuntimeComponentKind;
  name: string;
  description?: string;
  health: RuntimeHealthLevel;
  connection: RuntimeConnectionState;
  version?: string;
  build?: string;
  protocolVersion?: string;
  expectedVersion?: string;
  expectedProtocolVersion?: string;
  versionMatch: RuntimeVersionMatch;
  statusMessage?: string;
  endpointLabel?: string;
  lastHeartbeatAt?: number;
  managed: boolean;
  process?: RuntimeProcessInfo;
}

export interface RuntimeRecoveryAction {
  id: string;
  label: string;
  description?: string;
  destructive?: boolean;
}

export interface RuntimeHealthIssue {
  id: string;
  componentId?: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  title: string;
  message: string;
  code?: string;
  details?: string;
  occurredAt?: number;
  recoveryActions: RuntimeRecoveryAction[];
}

export interface RuntimeLogEntry {
  id: string;
  timestamp: number;
  level: RuntimeLogLevel;
  source: string;
  message: string;
  details?: string;
  correlationId?: string;
  file?: string;
  line?: number;
}

export interface RuntimeLogQuery {
  levels: RuntimeLogLevel[];
  sources: string[];
  search?: string;
  cursor?: string;
  limit?: number;
}

export interface RuntimeLogPage {
  entries: RuntimeLogEntry[];
  nextCursor?: string;
  totalEstimate?: number;
  observedAt?: number;
}

export interface RuntimeLogActionRequest {
  entryIds: string[];
  format: 'text' | 'jsonl';
  includeDetails: boolean;
}

export interface RuntimeLogSource {
  id: string;
  label: string;
  description?: string;
}

export interface EnvironmentCapability {
  id: string;
  category: string;
  name: string;
  description?: string;
  status: EnvironmentCapabilityStatus;
  required: boolean;
  observedVersion?: string;
  observedPath?: string;
  detail?: string;
  remediation?: string;
}

export interface DiagnosticSectionOption {
  id: string;
  name: string;
  description?: string;
  available: boolean;
  unavailableReason?: string;
  recommended: boolean;
  mayContainSensitiveMetadata?: boolean;
}

export interface DiagnosticBundleProgress {
  operationId: string;
  percent?: number;
  currentStep?: string;
  completedSteps?: number;
  totalSteps?: number;
}

export interface DiagnosticBundleArtifact {
  id: string;
  name: string;
  path?: string;
  sizeBytes?: number;
  createdAt?: number;
  expiresAt?: number;
  includedSectionIds: string[];
  redactionApplied?: boolean;
  redactionSummary?: string;
}

export interface DiagnosticBundleState {
  phase: DiagnosticBundlePhase;
  sections: DiagnosticSectionOption[];
  progress?: DiagnosticBundleProgress;
  artifact?: DiagnosticBundleArtifact;
  error?: RuntimeHealthOperationError;
}

export interface RuntimeHealthOperationError {
  stage: 'load' | 'connection' | 'logs' | 'export' | 'recovery' | 'diagnostics' | 'filesystem';
  message: string;
  code?: string;
  details?: string;
  retryable?: boolean;
  occurredAt?: number;
}

export interface RuntimeHealthSnapshot {
  overallHealth: RuntimeHealthLevel;
  connection: RuntimeConnectionState;
  connectionMessage?: string;
  components: RuntimeComponentHealth[];
  issues: RuntimeHealthIssue[];
  environment: EnvironmentCapability[];
  logSources: RuntimeLogSource[];
  diagnostics: DiagnosticBundleState;
  capabilities: RuntimeHealthCapabilities;
  dataDirectoryLabel?: string;
  logFileLabel?: string;
  observedAt?: number;
}

export interface RuntimeHealthController {
  load(signal?: AbortSignal): Promise<RuntimeHealthSnapshot>;
  subscribe?(listener: (snapshot: RuntimeHealthSnapshot) => void): () => void;
  reconnect?(): Promise<RuntimeHealthSnapshot | void>;
  restartComponent?(componentId: string): Promise<RuntimeHealthSnapshot | void>;
  runRecoveryAction?(issueId: string, actionId: string): Promise<RuntimeHealthSnapshot | void>;
  loadLogs?(query: RuntimeLogQuery, signal?: AbortSignal): Promise<RuntimeLogPage>;
  subscribeLogs?(listener: (entries: RuntimeLogEntry[]) => void): () => void;
  copyLogs?(request: RuntimeLogActionRequest): Promise<void>;
  exportLogs?(request: RuntimeLogActionRequest): Promise<void>;
  openDataDirectory?(): Promise<void>;
  revealLogFile?(): Promise<void>;
  generateDiagnosticBundle?(sectionIds: string[]): Promise<RuntimeHealthSnapshot | void>;
  cancelDiagnosticBundle?(operationId: string): Promise<RuntimeHealthSnapshot | void>;
  revealDiagnosticBundle?(artifactId: string): Promise<void>;
}

export interface RuntimeHealthCenterProps {
  controller: RuntimeHealthController;
  onClose?: () => void;
}

