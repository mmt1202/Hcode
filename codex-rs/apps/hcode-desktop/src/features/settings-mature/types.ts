export type SettingsSectionId =
  | 'providers'
  | 'models'
  | 'secrets'
  | 'permissions'
  | 'appearance'
  | 'personalization'
  | 'shortcuts'
  | 'git'
  | 'environment'
  | 'hooks'
  | 'data-transfer'
  | 'licenses'
  | 'telemetry';

export type SavePhase = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export interface UnavailableCapability {
  available: boolean;
  reason?: string;
  readOnly?: boolean;
}

export interface SecretReference {
  namespace: string;
  key: string;
  envVar: string;
}

export interface ModelView {
  id: string;
  model: string;
  displayName: string;
  description: string;
  isDefault: boolean;
  provider?: string;
  unavailableReason?: string;
}

export interface ProviderConfigView {
  configToml: string;
  issues: Array<{ field: string; message: string }>;
}

export interface PermissionSettings {
  approvalPolicy: string;
  sandboxMode: string;
  networkAccess: boolean;
  writableRoots: string[];
}

export interface AppearanceSettings {
  theme: 'system' | 'light' | 'dark';
  density: 'comfortable' | 'compact';
  fontSize: number;
  monospaceFont: string;
}

export interface PersonalizationSettings {
  emptyState: 'suggestions' | 'recent-projects' | 'minimal';
  responseStyle: 'concise' | 'balanced' | 'detailed';
  showOnboardingHints: boolean;
  showRecentProjects: boolean;
  restoreLastProject: boolean;
  celebrateCompletedTasks: boolean;
}

export interface ShortcutBinding {
  id: string;
  command: string;
  description: string;
  category: 'general' | 'composer' | 'approval' | 'panels' | 'navigation';
  keys: string[];
  defaultKeys: string[];
  scope: 'global' | 'workspace' | 'composer';
  editable: boolean;
  conflictWith?: string;
}

export interface ShortcutSettings {
  bindings: ShortcutBinding[];
}

export interface GitSettings {
  defaultBranch: string;
  branchPrefix: string;
  autoFetch: boolean;
  signCommits: boolean;
  diffLayout: 'unified' | 'split';
  reviewBase: 'default-branch' | 'merge-base' | 'working-tree';
  githubCliEnabled: boolean;
  showCiChecks: boolean;
  autoRefreshCi: boolean;
}

export interface EnvironmentVariable {
  name: string;
  value?: string;
  secretRef?: SecretReference;
  source?: string;
}

export interface ToolchainPath {
  id: string;
  label: string;
  path: string;
  detected: boolean;
  source?: string;
}

export interface RemoteEnvironment {
  id: string;
  name: string;
  kind: 'wsl' | 'ssh' | 'container';
  address?: string;
  distribution?: string;
  workspaceRoot?: string;
  connected?: boolean;
  statusMessage?: string;
}

export interface EnvironmentSettings {
  executionTarget: 'windows' | 'wsl' | 'remote';
  defaultShell: string;
  translateWindowsPaths: boolean;
  wslDistribution?: string;
  remotes: RemoteEnvironment[];
  toolchains: ToolchainPath[];
  variables: EnvironmentVariable[];
}

export type HookEvent = 'preToolUse' | 'postToolUse' | 'taskStart' | 'taskComplete';

export interface HookDefinition {
  id: string;
  name: string;
  scope: 'user' | 'project';
  event: HookEvent;
  command: string;
  enabled: boolean;
  trusted: boolean;
  workingDirectory?: string;
  timeoutSeconds: number;
}

export interface HookSettings {
  projectTrusted: boolean;
  hooks: HookDefinition[];
}

export type TransferCategory = 'conversations' | 'memories' | 'settings' | 'agent-data';

export interface DataTransferSettings {
  exportFormats: Array<'zip' | 'json'>;
  importSources: Array<'hcode' | 'codex' | 'claude' | 'aionui'>;
  lastExportAt?: number;
  lastImportAt?: number;
}

export interface DataExportRequest {
  categories: TransferCategory[];
  format: 'zip' | 'json';
  includeSensitive: false;
}

export interface DataImportRequest {
  source: 'hcode' | 'codex' | 'claude' | 'aionui';
  categories: TransferCategory[];
  conflictPolicy: 'skip' | 'merge' | 'replace';
}

export interface DataTransferResult {
  fileName?: string;
  importedCount?: number;
  exportedCount?: number;
  warnings: string[];
}

export interface LicenseEntry {
  id: string;
  name: string;
  license: string;
  notice?: string;
  sourcePath: string;
  homepage?: string;
}

export interface LicenseCatalog {
  productName: string;
  productVersion?: string;
  entries: LicenseEntry[];
}

export interface TelemetryDisclosure {
  id: string;
  label: string;
  description: string;
  collected: boolean;
  containsContent: boolean;
}

export interface TelemetrySettings {
  enabled: boolean;
  crashReports: boolean;
  performanceMetrics: boolean;
  featureUsage: boolean;
  disclosures: TelemetryDisclosure[];
  endpointLabel?: string;
  policyUrl?: string;
}

export interface SettingsSnapshot {
  providers: ProviderConfigView;
  models: ModelView[];
  secrets: SecretReference[];
  permissions?: PermissionSettings;
  appearance?: AppearanceSettings;
  personalization?: PersonalizationSettings;
  shortcuts?: ShortcutSettings;
  git?: GitSettings;
  environment?: EnvironmentSettings;
  hooks?: HookSettings;
  dataTransfer?: DataTransferSettings;
  licenses?: LicenseCatalog;
  telemetry?: TelemetrySettings;
  capabilities: Record<SettingsSectionId, UnavailableCapability>;
}

export interface SettingsMatureController {
  load(): Promise<SettingsSnapshot>;
  saveProviderConfig(configToml: string): Promise<ProviderConfigView>;
  validateProviderConfig(configToml: string): Promise<ProviderConfigView>;
  saveSecrets(secrets: SecretReference[]): Promise<SecretReference[]>;
  savePermissions?(settings: PermissionSettings): Promise<PermissionSettings>;
  saveAppearance?(settings: AppearanceSettings): Promise<AppearanceSettings>;
  savePersonalization?(settings: PersonalizationSettings): Promise<PersonalizationSettings>;
  saveShortcuts?(settings: ShortcutSettings): Promise<ShortcutSettings>;
  resetShortcut?(bindingId: string): Promise<ShortcutSettings>;
  saveGit?(settings: GitSettings): Promise<GitSettings>;
  saveEnvironment?(settings: EnvironmentSettings): Promise<EnvironmentSettings>;
  detectToolchains?(): Promise<EnvironmentSettings>;
  testRemoteEnvironment?(environmentId: string): Promise<RemoteEnvironment>;
  saveHooks?(settings: HookSettings): Promise<HookSettings>;
  exportData?(request: DataExportRequest): Promise<DataTransferResult>;
  importData?(request: DataImportRequest): Promise<DataTransferResult>;
  revealLicenseSource?(sourcePath: string): Promise<void>;
  saveTelemetry?(settings: TelemetrySettings): Promise<TelemetrySettings>;
  openTelemetryPolicy?(): Promise<void>;
}

export type SettingsMatureCapabilitySnapshot = Partial<
  Pick<
    SettingsSnapshot,
    | 'permissions'
    | 'appearance'
    | 'personalization'
    | 'shortcuts'
    | 'git'
    | 'environment'
    | 'hooks'
    | 'dataTransfer'
    | 'licenses'
    | 'telemetry'
  >
>;

/**
 * Supplies settings backed by a real desktop or Runtime implementation.
 * Missing operations remain unavailable; the HCode controller never invents
 * values for a section that the source did not return.
 */
export interface SettingsMatureCapabilitySource {
  load(): Promise<SettingsMatureCapabilitySnapshot>;
  savePermissions?(settings: PermissionSettings): Promise<PermissionSettings>;
  saveAppearance?(settings: AppearanceSettings): Promise<AppearanceSettings>;
  savePersonalization?(settings: PersonalizationSettings): Promise<PersonalizationSettings>;
  saveShortcuts?(settings: ShortcutSettings): Promise<ShortcutSettings>;
  resetShortcut?(bindingId: string): Promise<ShortcutSettings>;
  saveGit?(settings: GitSettings): Promise<GitSettings>;
  saveEnvironment?(settings: EnvironmentSettings): Promise<EnvironmentSettings>;
  detectToolchains?(): Promise<EnvironmentSettings>;
  testRemoteEnvironment?(environmentId: string): Promise<RemoteEnvironment>;
  saveHooks?(settings: HookSettings): Promise<HookSettings>;
  exportData?(request: DataExportRequest): Promise<DataTransferResult>;
  importData?(request: DataImportRequest): Promise<DataTransferResult>;
  revealLicenseSource?(sourcePath: string): Promise<void>;
  saveTelemetry?(settings: TelemetrySettings): Promise<TelemetrySettings>;
  openTelemetryPolicy?(): Promise<void>;
}

export interface SettingsMatureProps {
  controller: SettingsMatureController;
  initialSection?: SettingsSectionId;
  onClose?: () => void;
  onSaved?: (section: SettingsSectionId) => void;
}
