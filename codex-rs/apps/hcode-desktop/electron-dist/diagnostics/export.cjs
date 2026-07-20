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
exports.authorizeDiagnosticExport = authorizeDiagnosticExport;
exports.writeDiagnosticExport = writeDiagnosticExport;
const node_fs_1 = require("node:fs");
const node_crypto_1 = require("node:crypto");
const path = __importStar(require("node:path"));
const AUTHORIZATION_LIFETIME_MS = 60_000;
const MAX_PENDING_AUTHORIZATIONS = 16;
const authorizations = new Map();
function canonicalDestination(destination) {
    const resolved = path.resolve(destination);
    if (path.extname(resolved).toLowerCase() !== '.json') {
        throw new Error('Diagnostic export must use a .json filename');
    }
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}
function authorizeDiagnosticExport(destination) {
    const now = Date.now();
    for (const [token, authorization] of authorizations) {
        if (authorization.expiresAt <= now)
            authorizations.delete(token);
    }
    while (authorizations.size >= MAX_PENDING_AUTHORIZATIONS) {
        const oldestToken = authorizations.keys().next().value;
        if (!oldestToken)
            break;
        authorizations.delete(oldestToken);
    }
    const token = (0, node_crypto_1.randomUUID)();
    const expiresAt = now + AUTHORIZATION_LIFETIME_MS;
    authorizations.set(token, { destination: canonicalDestination(destination), expiresAt });
    return { token, expiresAt: new Date(expiresAt).toISOString() };
}
function consumeAuthorization(destination, authorization) {
    const issued = authorizations.get(authorization.token);
    authorizations.delete(authorization.token);
    if (!issued || issued.expiresAt <= Date.now() || issued.destination !== canonicalDestination(destination)) {
        throw new Error('Diagnostic export authorization is missing, expired, already used, or bound to another destination');
    }
}
function metadataOnlySnapshot(snapshot) {
    return JSON.parse(JSON.stringify(snapshot, (_key, value) => {
        if (typeof value !== 'string')
            return value;
        return value
            .replace(/(?:bearer\s+|token[=:]\s*)[^\s,;]+/gi, '[REDACTED]')
            .replace(/(?:[A-Za-z]:\\|\/(?:Users|home)\/)[^\s"']+/g, '[REDACTED_PATH]');
    }));
}
async function writeDiagnosticExport(destination, snapshot, authorization) {
    const resolved = path.resolve(destination);
    consumeAuthorization(resolved, authorization);
    const temporary = `${resolved}.tmp`;
    try {
        await node_fs_1.promises.writeFile(temporary, `${JSON.stringify(metadataOnlySnapshot(snapshot), null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
        await node_fs_1.promises.rename(temporary, resolved);
    }
    catch (error) {
        await node_fs_1.promises.rm(temporary, { force: true }).catch(() => undefined);
        throw error;
    }
}
