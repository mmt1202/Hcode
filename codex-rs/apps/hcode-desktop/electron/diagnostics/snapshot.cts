import { app } from 'electron';
import { recentDiagnosticEvents } from './crash-ledger.cjs';
import { DIAGNOSTIC_RETENTION_POLICY } from './retention-policy.cjs';
import type { RuntimeStatus } from '../runtime-supervisor.cjs';
import type { DiagnosticHealth, DiagnosticSnapshot, UpdateDiagnosticState } from './types.cjs';

function healthFor(runtime: RuntimeStatus): DiagnosticHealth {
  if (runtime.state === 'failed') return 'degraded';
  if (runtime.state === 'stopped') return 'unavailable';
  return 'unknown';
}

export async function createDiagnosticSnapshot(
  runtime: RuntimeStatus,
  update: UpdateDiagnosticState,
): Promise<DiagnosticSnapshot> {
  return {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    application: { name: app.getName(), version: app.getVersion(), packaged: app.isPackaged },
    platform: { os: process.platform, arch: process.arch, electron: process.versions.electron, chrome: process.versions.chrome },
    health: healthFor(runtime),
    runtime: {
      state: runtime.state,
      restartCount: runtime.restartCount,
      lastExitCode: runtime.lastExitCode,
      errorPresent: Boolean(runtime.lastError),
    },
    update,
    recentEvents: await recentDiagnosticEvents(),
    privacy: {
      telemetryUpload: 'disabled',
      exportedContent: 'metadata-only',
      consentRequiredForExport: true,
      authorizationPersistence: 'none',
    },
    assessments: { performance: 'not-measured', accessibility: 'not-assessed', compatibility: 'not-assessed' },
    retention: DIAGNOSTIC_RETENTION_POLICY,
  };
}
