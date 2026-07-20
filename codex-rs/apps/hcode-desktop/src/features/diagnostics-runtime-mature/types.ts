export type Availability = 'available' | 'unavailable' | 'error';
export type RuntimeState = 'stopped' | 'starting' | 'running' | 'restarting' | 'failed' | 'unknown';
export type DiagnosticHealth = 'degraded' | 'unavailable' | 'unknown';
export type UpdateState = 'unavailable' | 'checking' | 'available' | 'downloaded' | 'failed' | 'unknown';

export interface DiagnosticEventView {
  kind: 'main-process' | 'renderer' | 'runtime';
  outcome: 'recovered' | 'restart-scheduled' | 'failed';
  occurredAt: string;
}

export interface DiagnosticsRuntimeSnapshot {
  availability: Availability;
  observedAt: string | null;
  health: DiagnosticHealth;
  runtime: {
    state: RuntimeState;
    restartCount: number | null;
    lastExitCode: number | null;
    errorPresent: boolean;
  };
  update: {
    state: UpdateState;
    source: 'not-configured' | 'local-updater' | 'unknown';
    checkedAt: string | null;
    signature: 'not-reported';
    upload: 'not-reported';
  };
  events: readonly DiagnosticEventView[];
  privacy: {
    telemetryUpload: 'disabled' | 'unknown';
    exportedContent: 'metadata-only' | 'unknown';
    consentRequiredForExport: boolean;
    authorizationPersistence: 'none' | 'unknown';
  };
  assessments: {
    performance: string;
    accessibility: string;
    compatibility: string;
  };
  message: string | null;
}

export interface DiagnosticsBridge {
  load(): Promise<DiagnosticsRuntimeSnapshot>;
  subscribe(listener: (snapshot: DiagnosticsRuntimeSnapshot) => void): () => void;
  exportOnce(): Promise<{ exported: boolean; fileName?: string; reason?: string }>;
}

export interface DiagnosticsRuntimePanelProps {
  bridge?: DiagnosticsBridge;
  className?: string;
}
