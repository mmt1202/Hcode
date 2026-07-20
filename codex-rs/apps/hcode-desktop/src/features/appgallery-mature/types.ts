export type AppGalleryCheckCategory =
  | 'packageSigning'
  | 'permissionPrivacy'
  | 'storeAssets'
  | 'versionMetadata'
  | 'compatibility'
  | 'compliance';

export type AppGalleryCheckStatus =
  | 'passed'
  | 'warning'
  | 'failed'
  | 'notChecked'
  | 'unavailable';

export type AppGalleryIssueSeverity = 'blocker' | 'error' | 'warning' | 'info';
export type AppGalleryReportVerdict = 'ready' | 'needsReview' | 'blocked' | 'incomplete';
export type AppGalleryAssetKind = 'icon' | 'screenshot' | 'featureGraphic' | 'other';
export type AppGalleryExportFormat = 'json' | 'markdown' | 'csv';

export type AppGalleryCapabilityName =
  | 'load'
  | 'scan'
  | 'rescan'
  | 'exportChecklist'
  | 'openLocation'
  | 'startFix';

export interface AppGalleryCapability {
  available: boolean;
  reason?: string;
}

export type AppGalleryCapabilities = Record<
  AppGalleryCapabilityName,
  AppGalleryCapability
>;

export interface AppGallerySourceLocation {
  path: string;
  line?: number;
  column?: number;
}

export interface AppGalleryIssueRecord {
  id: string;
  category: AppGalleryCheckCategory;
  severity: AppGalleryIssueSeverity;
  title: string;
  description: string;
  evidence?: string;
  suggestion?: string;
  ruleId?: string;
  documentationUrl?: string;
  location?: AppGallerySourceLocation;
  fixAvailable?: boolean;
}

export interface AppGalleryCheckRecord {
  id: string;
  category: AppGalleryCheckCategory;
  title: string;
  status: AppGalleryCheckStatus;
  summary?: string;
  source?: string;
  observedValue?: string;
  expectedValue?: string;
  issueIds: string[];
}

export interface AppGalleryCategoryResult {
  category: AppGalleryCheckCategory;
  status: AppGalleryCheckStatus;
  checks: AppGalleryCheckRecord[];
  summary?: string;
}

export interface AppGalleryAssetRecord {
  id: string;
  kind: AppGalleryAssetKind;
  name: string;
  path: string;
  status: AppGalleryCheckStatus;
  previewUrl?: string;
  width?: number;
  height?: number;
  fileSizeBytes?: number;
  note?: string;
}

export interface AppGalleryPackageRecord {
  artifactPath?: string;
  artifactName?: string;
  bundleName?: string;
  appId?: string;
  sizeBytes?: number;
  signatureStatus: AppGalleryCheckStatus;
  signer?: string;
  certificateExpiresAt?: number;
  signatureScheme?: string;
}

export interface AppGalleryVersionRecord {
  versionName?: string;
  versionCode?: number;
  compatibleSdkVersion?: string;
  targetSdkVersion?: string;
  compileSdkVersion?: string;
  deviceTypes?: string[];
}

export interface AppGalleryReportSummary {
  passed: number;
  warnings: number;
  errors: number;
  blockers: number;
  notChecked: number;
}

export interface AppGalleryReport {
  id: string;
  workspaceRoot: string;
  projectName: string;
  verdict: AppGalleryReportVerdict;
  generatedAt: number;
  scannerVersion?: string;
  package: AppGalleryPackageRecord;
  version: AppGalleryVersionRecord;
  summary: AppGalleryReportSummary;
  categories: AppGalleryCategoryResult[];
  issues: AppGalleryIssueRecord[];
  assets: AppGalleryAssetRecord[];
}

export interface AppGallerySnapshot {
  workspaceRoot: string;
  capabilities: AppGalleryCapabilities;
  report?: AppGalleryReport;
  refreshedAt?: number;
}

export interface AppGalleryExportResult {
  path?: string;
  content?: string;
  format: AppGalleryExportFormat;
}

/**
 * Runtime boundary for AppGallery inspection. Implementations must return only
 * observed scanner output; the UI never synthesizes passing or failing checks.
 */
export interface AppGalleryCenterController {
  load(workspaceRoot: string, signal?: AbortSignal): Promise<AppGallerySnapshot>;
  scan?(workspaceRoot: string): Promise<AppGalleryReport>;
  rescan?(reportId: string): Promise<AppGalleryReport>;
  exportChecklist?(
    reportId: string,
    format: AppGalleryExportFormat,
  ): Promise<AppGalleryExportResult>;
  openLocation?(location: AppGallerySourceLocation): Promise<void>;
  startFix?(reportId: string, issueId: string): Promise<void>;
}

export interface AppGalleryCenterProps {
  controller: AppGalleryCenterController;
  workspaceRoot: string | null;
  onClose?: () => void;
}

