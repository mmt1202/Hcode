"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDiagnosticSnapshot = createDiagnosticSnapshot;
const electron_1 = require("electron");
const crash_ledger_cjs_1 = require("./crash-ledger.cjs");
const retention_policy_cjs_1 = require("./retention-policy.cjs");
function healthFor(runtime) {
    if (runtime.state === 'failed')
        return 'degraded';
    if (runtime.state === 'stopped')
        return 'unavailable';
    return 'unknown';
}
async function createDiagnosticSnapshot(runtime, update) {
    return {
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        application: { name: electron_1.app.getName(), version: electron_1.app.getVersion(), packaged: electron_1.app.isPackaged },
        platform: { os: process.platform, arch: process.arch, electron: process.versions.electron, chrome: process.versions.chrome },
        health: healthFor(runtime),
        runtime: {
            state: runtime.state,
            restartCount: runtime.restartCount,
            lastExitCode: runtime.lastExitCode,
            errorPresent: Boolean(runtime.lastError),
        },
        update,
        recentEvents: await (0, crash_ledger_cjs_1.recentDiagnosticEvents)(),
        privacy: {
            telemetryUpload: 'disabled',
            exportedContent: 'metadata-only',
            consentRequiredForExport: true,
            authorizationPersistence: 'none',
        },
        assessments: { performance: 'not-measured', accessibility: 'not-assessed', compatibility: 'not-assessed' },
        retention: retention_policy_cjs_1.DIAGNOSTIC_RETENTION_POLICY,
    };
}
