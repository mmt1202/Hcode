import type {
  DiagnosticEventView,
  DiagnosticHealth,
  DiagnosticsBridge,
  DiagnosticsRuntimeSnapshot,
  RuntimeState,
  UpdateState,
} from './types';

interface DesktopBridge {
  getDiagnosticSnapshot?: () => Promise<unknown>;
  getRuntimeStatus?: () => Promise<unknown>;
  exportDiagnostics?: () => Promise<unknown>;
  onRuntimeEvent?: (listener: (payload: Record<string, unknown>) => void) => () => void;
}

const runtimeStates = new Set<RuntimeState>(['stopped', 'starting', 'running', 'restarting', 'failed']);
const updateStates = new Set<UpdateState>(['unavailable', 'checking', 'available', 'downloaded', 'failed']);
const diagnosticHealth = new Set<DiagnosticHealth>(['degraded', 'unavailable', 'unknown']);
const eventKinds = new Set<DiagnosticEventView['kind']>(['main-process', 'renderer', 'runtime']);
const eventOutcomes = new Set<DiagnosticEventView['outcome']>(['recovered', 'restart-scheduled', 'failed']);
const sensitive = /(?:bearer\s+|token|secret|password|credential|prompt|file.?content|[a-z]:\\|\/(?:users|home)\/)/i;

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function safeText(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !value || sensitive.test(value)) return fallback;
  return value.slice(0, 80);
}

function timestamp(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function nonNegativeInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function exitCode(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : null;
}

function parseEvents(value: unknown): readonly DiagnosticEventView[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-50).flatMap((candidate) => {
    const item = record(candidate);
    const kind = item?.kind;
    const outcome = item?.outcome;
    const occurredAt = timestamp(item?.occurredAt);
    return typeof kind === 'string' && eventKinds.has(kind as DiagnosticEventView['kind'])
      && typeof outcome === 'string' && eventOutcomes.has(outcome as DiagnosticEventView['outcome']) && occurredAt
      ? [{ kind: kind as DiagnosticEventView['kind'], outcome: outcome as DiagnosticEventView['outcome'], occurredAt }]
      : [];
  });
}

function unavailable(message = 'unavailable: Electron 诊断桥未提供'): DiagnosticsRuntimeSnapshot {
  return {
    availability: 'unavailable', observedAt: null, health: 'unavailable',
    runtime: { state: 'unknown', restartCount: null, lastExitCode: null, errorPresent: false },
    update: { state: 'unavailable', source: 'unknown', checkedAt: null, signature: 'not-reported', upload: 'not-reported' },
    events: [],
    privacy: { telemetryUpload: 'unknown', exportedContent: 'unknown', consentRequiredForExport: false, authorizationPersistence: 'unknown' },
    assessments: { performance: 'not-measured', accessibility: 'not-assessed', compatibility: 'not-assessed' },
    message,
  };
}

function parseSnapshot(value: unknown, runtimeFallback?: unknown): DiagnosticsRuntimeSnapshot {
  const root = record(value);
  if (!root) return unavailable('unavailable: Electron 诊断桥未返回可识别快照');
  const runtime = record(root.runtime) ?? record(runtimeFallback) ?? {};
  const update = record(root.update) ?? {};
  const privacy = record(root.privacy) ?? {};
  const assessments = record(root.assessments) ?? {};
  const runtimeState = runtime.state;
  const updateState = update.state;
  const health = root.health;
  const source = update.source;
  return {
    availability: 'available',
    observedAt: timestamp(root.createdAt),
    health: typeof health === 'string' && diagnosticHealth.has(health as DiagnosticHealth) ? health as DiagnosticHealth : 'unknown',
    runtime: {
      state: typeof runtimeState === 'string' && runtimeStates.has(runtimeState as RuntimeState) ? runtimeState as RuntimeState : 'unknown',
      restartCount: nonNegativeInteger(runtime.restartCount),
      lastExitCode: exitCode(runtime.lastExitCode),
      errorPresent: runtime.errorPresent === true || typeof runtime.lastError === 'string',
    },
    update: {
      state: typeof updateState === 'string' && updateStates.has(updateState as UpdateState) ? updateState as UpdateState : 'unknown',
      source: source === 'not-configured' || source === 'local-updater' ? source : 'unknown',
      checkedAt: timestamp(update.checkedAt),
      signature: 'not-reported',
      upload: 'not-reported',
    },
    events: parseEvents(root.recentEvents),
    privacy: {
      telemetryUpload: privacy.telemetryUpload === 'disabled' ? 'disabled' : 'unknown',
      exportedContent: privacy.exportedContent === 'metadata-only' ? 'metadata-only' : 'unknown',
      consentRequiredForExport: privacy.consentRequiredForExport === true,
      authorizationPersistence: privacy.authorizationPersistence === 'none' ? 'none' : 'unknown',
    },
    assessments: {
      performance: safeText(assessments.performance, 'not-measured'),
      accessibility: safeText(assessments.accessibility, 'not-assessed'),
      compatibility: safeText(assessments.compatibility, 'not-assessed'),
    },
    message: null,
  };
}

function desktopBridge(): DesktopBridge | undefined {
  return (window as Window & { hcode?: DesktopBridge }).hcode;
}

function fileNameOnly(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const name = value.split(/[\\/]/).pop();
  return name && !sensitive.test(name) ? name.slice(0, 120) : undefined;
}

export function createElectronDiagnosticsBridge(): DiagnosticsBridge {
  const load = async (): Promise<DiagnosticsRuntimeSnapshot> => {
    const api = desktopBridge();
    if (!api?.getDiagnosticSnapshot) return unavailable();
    try {
      const [snapshot, runtime] = await Promise.all([
        api.getDiagnosticSnapshot(),
        api.getRuntimeStatus?.().catch(() => undefined),
      ]);
      return parseSnapshot(snapshot, runtime);
    } catch {
      return { ...unavailable('unavailable: 本地诊断读取失败'), availability: 'error' };
    }
  };
  return {
    load,
    subscribe(listener) {
      const api = desktopBridge();
      if (!api?.onRuntimeEvent) return () => undefined;
      return api.onRuntimeEvent(() => { void load().then(listener); });
    },
    async exportOnce() {
      const api = desktopBridge();
      if (!api?.exportDiagnostics) return { exported: false, reason: 'unavailable: 一次性授权导出桥未提供' };
      try {
        const result = record(await api.exportDiagnostics());
        return result?.exported === true
          ? { exported: true, fileName: fileNameOnly(result.path) }
          : { exported: false, reason: safeText(result?.reason, '导出已取消或未获授权') };
      } catch {
        return { exported: false, reason: '导出失败；没有数据被此面板上传' };
      }
    },
  };
}

export { unavailable as unavailableDiagnosticsSnapshot };
