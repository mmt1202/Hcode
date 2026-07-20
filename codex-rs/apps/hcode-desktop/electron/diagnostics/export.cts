import { promises as fs } from 'node:fs';
import { randomUUID } from 'node:crypto';
import * as path from 'node:path';
import type { DiagnosticExportAuthorization, DiagnosticSnapshot } from './types.cjs';

const AUTHORIZATION_LIFETIME_MS = 60_000;
const MAX_PENDING_AUTHORIZATIONS = 16;
const authorizations = new Map<string, { destination: string; expiresAt: number }>();

function canonicalDestination(destination: string): string {
  const resolved = path.resolve(destination);
  if (path.extname(resolved).toLowerCase() !== '.json') {
    throw new Error('Diagnostic export must use a .json filename');
  }
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function authorizeDiagnosticExport(destination: string): DiagnosticExportAuthorization {
  const now = Date.now();
  for (const [token, authorization] of authorizations) {
    if (authorization.expiresAt <= now) authorizations.delete(token);
  }
  while (authorizations.size >= MAX_PENDING_AUTHORIZATIONS) {
    const oldestToken = authorizations.keys().next().value as string | undefined;
    if (!oldestToken) break;
    authorizations.delete(oldestToken);
  }
  const token = randomUUID();
  const expiresAt = now + AUTHORIZATION_LIFETIME_MS;
  authorizations.set(token, { destination: canonicalDestination(destination), expiresAt });
  return { token, expiresAt: new Date(expiresAt).toISOString() };
}

function consumeAuthorization(destination: string, authorization: DiagnosticExportAuthorization): void {
  const issued = authorizations.get(authorization.token);
  authorizations.delete(authorization.token);
  if (!issued || issued.expiresAt <= Date.now() || issued.destination !== canonicalDestination(destination)) {
    throw new Error('Diagnostic export authorization is missing, expired, already used, or bound to another destination');
  }
}

function metadataOnlySnapshot(snapshot: DiagnosticSnapshot): DiagnosticSnapshot {
  return JSON.parse(JSON.stringify(snapshot, (_key, value) => {
    if (typeof value !== 'string') return value;
    return value
      .replace(/(?:bearer\s+|token[=:]\s*)[^\s,;]+/gi, '[REDACTED]')
      .replace(/(?:[A-Za-z]:\\|\/(?:Users|home)\/)[^\s"']+/g, '[REDACTED_PATH]');
  })) as DiagnosticSnapshot;
}

export async function writeDiagnosticExport(
  destination: string,
  snapshot: DiagnosticSnapshot,
  authorization: DiagnosticExportAuthorization,
): Promise<void> {
  const resolved = path.resolve(destination);
  consumeAuthorization(resolved, authorization);
  const temporary = `${resolved}.tmp`;
  try {
    await fs.writeFile(temporary, `${JSON.stringify(metadataOnlySnapshot(snapshot), null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    await fs.rename(temporary, resolved);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => undefined);
    throw error;
  }
}
