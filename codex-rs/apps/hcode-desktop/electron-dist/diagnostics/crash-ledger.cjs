"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordDiagnosticEvent = recordDiagnosticEvent;
exports.recentDiagnosticEvents = recentDiagnosticEvents;
const node_fs_1 = require("node:fs");
const path = __importStar(require("node:path"));
const electron_1 = require("electron");
const retention_policy_cjs_1 = require("./retention-policy.cjs");
function ledgerPath() {
    return path.join(electron_1.app.getPath('userData'), 'diagnostics', 'crash-events.json');
}
function isDiagnosticEvent(value) {
    if (!value || typeof value !== 'object')
        return false;
    const event = value;
    return (event.kind === 'main-process' || event.kind === 'renderer' || event.kind === 'runtime')
        && (event.outcome === 'recovered' || event.outcome === 'restart-scheduled' || event.outcome === 'failed')
        && typeof event.occurredAt === 'string';
}
async function readLedger() {
    try {
        const parsed = JSON.parse(await node_fs_1.promises.readFile(ledgerPath(), 'utf8'));
        return Array.isArray(parsed) ? parsed.filter(isDiagnosticEvent) : [];
    }
    catch {
        return [];
    }
}
function retainedEvents(events, now = Date.now()) {
    const oldest = now - retention_policy_cjs_1.DIAGNOSTIC_RETENTION_POLICY.crashLedger.maximumAgeDays * 24 * 60 * 60 * 1000;
    return events
        .filter((event) => {
        const occurredAt = Date.parse(event.occurredAt);
        return Number.isFinite(occurredAt) && occurredAt >= oldest && occurredAt <= now;
    })
        .slice(-retention_policy_cjs_1.DIAGNOSTIC_RETENTION_POLICY.crashLedger.maximumEvents);
}
async function writeLedger(events) {
    const destination = ledgerPath();
    const temporary = `${destination}.tmp`;
    await node_fs_1.promises.mkdir(path.dirname(destination), { recursive: true });
    try {
        await node_fs_1.promises.writeFile(temporary, `${JSON.stringify(events)}\n`, { encoding: 'utf8', mode: 0o600 });
        await node_fs_1.promises.rename(temporary, destination);
    }
    catch (error) {
        await node_fs_1.promises.rm(temporary, { force: true }).catch(() => undefined);
        throw error;
    }
}
async function recordDiagnosticEvent(kind, outcome) {
    const now = Date.now();
    const events = retainedEvents((await readLedger()).concat({ kind, outcome, occurredAt: new Date(now).toISOString() }), now);
    await writeLedger(events);
}
async function recentDiagnosticEvents() {
    const stored = await readLedger();
    const retained = retainedEvents(stored);
    if (retained.length !== stored.length)
        await writeLedger(retained);
    return retained;
}
