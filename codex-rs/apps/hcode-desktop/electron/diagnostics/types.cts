import type { RuntimeStatus } from '../runtime-supervisor.cjs';

export type DiagnosticHealth = 'degraded' | 'unavailable' | 'unknown';
export type DiagnosticEventKind = 'main-process' | 'renderer' | 'runtime';

export interface DiagnosticEvent {
  kind: DiagnosticEventKind;
  outcome: 'recovered' | 'restart-scheduled' | 'failed';
  occurredAt: string;
}

export interface UpdateDiagnosticState {
  state: 'unavailable' | 'checking' | 'available' | 'downloaded' | 'failed';
  checkedAt?: string;
  source: 'not-configured' | 'local-updater';
}

export interface DiagnosticExportAuthorization {
  token: string;
  expiresAt: string;
}

export interface DiagnosticSnapshot {
  schemaVersion: 1;
  createdAt: string;
  application: { name: string; version: string; packaged: boolean };
  platform: { os: NodeJS.Platform; arch: string; electron: string; chrome: string };
  health: DiagnosticHealth;
  runtime: Pick<RuntimeStatus, 'state' | 'restartCount' | 'lastExitCode'> & {
    errorPresent: boolean;
  };
  update: UpdateDiagnosticState;
  recentEvents: readonly DiagnosticEvent[];
  privacy: {
    telemetryUpload: 'disabled';
    exportedContent: 'metadata-only';
    consentRequiredForExport: true;
    authorizationPersistence: 'none';
  };
  assessments: {
    performance: 'not-measured';
    accessibility: 'not-assessed';
    compatibility: 'not-assessed';
  };
  retention: Record<string, unknown>;
}
