export type PerformanceCategory = 'webview' | 'video' | 'startup' | 'memory' | 'frame' | 'network';
export type PerformanceSeverity = 'info' | 'warning' | 'critical';
export type PerformanceMetricStatus = 'good' | 'warning' | 'critical' | 'unknown';
export type SamplingSessionStatus = 'preparing' | 'running' | 'stopping' | 'completed' | 'failed';
export type DeviceConnectionStatus = 'online' | 'offline' | 'unauthorized' | 'busy';
export type PerformanceCapabilityId = 'devices' | 'sampling' | 'sessionDetails' | 'liveStream' | 'export' | 'sourceNavigation';

export interface PerformanceCapability {
  available: boolean;
  reason?: string;
}

export interface PerformanceDevice {
  id: string;
  name: string;
  model?: string;
  type: 'physical' | 'emulator' | 'remote';
  connectionStatus: DeviceConnectionStatus;
  osVersion?: string;
  apiVersion?: string;
  supportedCategories: PerformanceCategory[];
  unavailableReason?: string;
}

export interface PerformanceMetric {
  id: string;
  category: PerformanceCategory;
  label: string;
  value: number;
  unit: string;
  status: PerformanceMetricStatus;
  description?: string;
  delta?: number;
  threshold?: number;
  lowerIsBetter?: boolean;
}

export interface PerformanceTimelinePoint {
  elapsedMs: number;
  values: Record<string, number>;
}

export interface PerformanceTimelineEvent {
  id: string;
  elapsedMs: number;
  label: string;
  category?: PerformanceCategory;
  severity?: PerformanceSeverity;
  details?: string;
}

export interface SourceLocation {
  path: string;
  line?: number;
  column?: number;
  symbol?: string;
}

export interface PerformanceBottleneck {
  id: string;
  category: PerformanceCategory;
  severity: PerformanceSeverity;
  title: string;
  summary: string;
  evidence: string[];
  impact?: string;
  confidence?: number;
  startMs?: number;
  endMs?: number;
  location?: SourceLocation;
}

export interface PerformanceRecommendation {
  id: string;
  category: PerformanceCategory;
  priority: PerformanceSeverity;
  title: string;
  description: string;
  expectedImpact?: string;
  rationale?: string;
  location?: SourceLocation;
}

export interface SamplingSessionSummary {
  id: string;
  name: string;
  deviceId: string;
  status: SamplingSessionStatus;
  categories: PerformanceCategory[];
  applicationName?: string;
  bundleName?: string;
  startedAt: number;
  endedAt?: number;
  sampleCount?: number;
  failureReason?: string;
}

export interface SamplingSessionDetail extends SamplingSessionSummary {
  metrics: PerformanceMetric[];
  timeline: PerformanceTimelinePoint[];
  events: PerformanceTimelineEvent[];
  bottlenecks: PerformanceBottleneck[];
  recommendations: PerformanceRecommendation[];
  samplingIntervalMs?: number;
}

export interface PerformanceSnapshot {
  capabilities: Record<PerformanceCapabilityId, PerformanceCapability>;
  devices: PerformanceDevice[];
  selectedDeviceId?: string;
  sessions: SamplingSessionSummary[];
  activeSessionId?: string;
  refreshedAt?: number;
}

export interface StartSamplingRequest {
  deviceId: string;
  categories: PerformanceCategory[];
  applicationId?: string;
  sessionName?: string;
}

export type PerformanceExportFormat = 'json' | 'csv' | 'trace';

export interface PerformanceExportResult {
  format: PerformanceExportFormat;
  path: string;
  sizeBytes?: number;
}

export interface PerformanceCenterController {
  load(signal?: AbortSignal): Promise<PerformanceSnapshot>;
  selectDevice?(deviceId: string): Promise<PerformanceSnapshot>;
  loadSession?(sessionId: string, signal?: AbortSignal): Promise<SamplingSessionDetail>;
  startSampling?(request: StartSamplingRequest): Promise<PerformanceSnapshot>;
  stopSampling?(sessionId: string): Promise<PerformanceSnapshot>;
  exportSession?(sessionId: string, format: PerformanceExportFormat): Promise<PerformanceExportResult>;
  openLocation?(location: SourceLocation): Promise<void>;
  subscribe?(listener: (snapshot: PerformanceSnapshot) => void): () => void;
  subscribeSession?(sessionId: string, listener: (detail: SamplingSessionDetail) => void): () => void;
}

export interface PerformanceCenterProps {
  controller: PerformanceCenterController;
  workspaceRoot?: string | null;
  initialSessionId?: string;
  className?: string;
  onClose?: () => void;
}
