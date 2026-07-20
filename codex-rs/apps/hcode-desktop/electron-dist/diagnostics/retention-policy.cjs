"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DIAGNOSTIC_RETENTION_POLICY = void 0;
exports.DIAGNOSTIC_RETENTION_POLICY = {
    schemaVersion: 1,
    telemetry: { upload: 'disabled', endpoint: null },
    crashLedger: { maximumEvents: 50, maximumAgeDays: 30, stores: ['kind', 'outcome', 'occurredAt'] },
    logs: { levels: ['debug', 'info', 'warn', 'error'], maximumFilesPerScope: 5, maximumBytesPerFile: 5 * 1024 * 1024, redaction: 'required' },
    exportedSnapshot: {
        persistentCopy: false,
        content: 'metadata-only',
        userConsent: 'required-each-time',
        authorizationLifetimeSeconds: 60,
        authorizationPersistence: 'none',
    },
    prohibitedContent: ['secret', 'token', 'credential', 'prompt', 'attachment', 'file-content', 'workspace-file-path', 'environment-value'],
};
