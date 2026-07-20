export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'upToDate'
  | 'available'
  | 'downloading'
  | 'paused'
  | 'downloaded'
  | 'installing'
  | 'restarting'
  | 'error';

export type UpdateChannelKind = 'stable' | 'preview' | 'nightly' | 'managed' | 'custom';
export type PackageOrigin = 'automatic' | 'manual' | 'offline';
export type PackageVerification = 'notStarted' | 'verifying' | 'verified' | 'failed' | 'unsupported';
export type VersionMatchStatus =
  | 'matched'
  | 'clientAhead'
  | 'runtimeAhead'
  | 'runtimeMissing'
  | 'incompatible'
  | 'unknown';

export type UpdateCapabilityName =
  | 'check'
  | 'changeChannel'
  | 'download'
  | 'pauseDownload'
  | 'resumeDownload'
  | 'install'
  | 'restartToInstall'
  | 'openReleasePage'
  | 'chooseOfflinePackage'
  | 'verifyOfflinePackage'
  | 'installOfflinePackage'
  | 'revealPackage'
  | 'saveSettings';

export interface UpdateCapabilityAvailability {
  available: boolean;
  reason?: string;
}

export type UpdateCenterCapabilities = Record<
  UpdateCapabilityName,
  UpdateCapabilityAvailability
>;

export interface DesktopComponentVersion {
  version: string;
  build?: string;
  protocolVersion?: string;
  commit?: string;
}

export interface RuntimeVersionMatch {
  status: VersionMatchStatus;
  message?: string;
  expectedRuntimeVersion?: string;
  requiredProtocolVersion?: string;
}

export interface UpdateChannel {
  id: string;
  name: string;
  description?: string;
  kind: UpdateChannelKind;
  managed?: boolean;
}

export interface ReleaseNoteSection {
  title?: string;
  items: string[];
}

export interface UpdateRelease {
  id: string;
  version: string;
  build?: string;
  publishedAt?: number;
  summary?: string;
  notes: ReleaseNoteSection[];
  channelId: string;
  releasePageAvailable?: boolean;
  bundledRuntimeVersion?: string;
  requiredProtocolVersion?: string;
  sizeBytes?: number;
  mandatory?: boolean;
}

export interface UpdateDownloadProgress {
  downloadId: string;
  percent?: number;
  transferredBytes?: number;
  totalBytes?: number;
  bytesPerSecond?: number;
  etaSeconds?: number;
}

export interface UpdatePackage {
  id: string;
  name: string;
  version?: string;
  runtimeVersion?: string;
  platform?: string;
  architecture?: string;
  format?: string;
  sizeBytes?: number;
  path?: string;
  origin: PackageOrigin;
  verification: PackageVerification;
  verificationMessage?: string;
  installable: boolean;
  installBlockedReason?: string;
}

export interface UpdateRuntimeError {
  stage: 'load' | 'check' | 'download' | 'verify' | 'install' | 'restart' | 'settings';
  message: string;
  code?: string;
  details?: string;
  retryable?: boolean;
  occurredAt?: number;
}

export interface AutomaticUpdateSettings {
  enabled: boolean;
  checkOnLaunch: boolean;
  downloadInBackground: boolean;
  installOnExit: boolean;
  allowMeteredNetwork: boolean;
  channelId: string;
}

export interface UpdateCenterSnapshot {
  phase: UpdatePhase;
  client: DesktopComponentVersion;
  runtime?: DesktopComponentVersion;
  runtimeMatch: RuntimeVersionMatch;
  channels: UpdateChannel[];
  selectedChannelId: string;
  settings: AutomaticUpdateSettings;
  capabilities: UpdateCenterCapabilities;
  availableRelease?: UpdateRelease;
  progress?: UpdateDownloadProgress;
  readyPackage?: UpdatePackage;
  offlinePackage?: UpdatePackage;
  error?: UpdateRuntimeError;
  lastCheckedAt?: number;
}

export interface UpdateCenterController {
  load(signal?: AbortSignal): Promise<UpdateCenterSnapshot>;
  subscribe?(listener: (snapshot: UpdateCenterSnapshot) => void): () => void;
  checkForUpdates?(channelId: string, signal?: AbortSignal): Promise<UpdateCenterSnapshot | void>;
  changeChannel?(channelId: string): Promise<UpdateCenterSnapshot | void>;
  download?(releaseId: string): Promise<UpdateCenterSnapshot | void>;
  pauseDownload?(downloadId: string): Promise<UpdateCenterSnapshot | void>;
  resumeDownload?(downloadId: string): Promise<UpdateCenterSnapshot | void>;
  install?(packageId: string): Promise<UpdateCenterSnapshot | void>;
  restartToInstall?(packageId: string): Promise<UpdateCenterSnapshot | void>;
  openReleasePage?(releaseId: string): Promise<void>;
  chooseOfflinePackage?(): Promise<UpdateCenterSnapshot | void>;
  verifyOfflinePackage?(packageId: string): Promise<UpdateCenterSnapshot | void>;
  installOfflinePackage?(packageId: string): Promise<UpdateCenterSnapshot | void>;
  revealPackage?(packageId: string): Promise<void>;
  saveSettings?(settings: AutomaticUpdateSettings): Promise<UpdateCenterSnapshot | void>;
}

export interface UpdateCenterProps {
  controller: UpdateCenterController;
  onClose?: () => void;
}

