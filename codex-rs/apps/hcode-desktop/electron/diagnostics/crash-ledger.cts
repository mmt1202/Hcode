import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { app } from 'electron';
import { DIAGNOSTIC_RETENTION_POLICY } from './retention-policy.cjs';
import type { DiagnosticEvent, DiagnosticEventKind } from './types.cjs';

function ledgerPath(): string {
  return path.join(app.getPath('userData'), 'diagnostics', 'crash-events.json');
}

function isDiagnosticEvent(value: unknown): value is DiagnosticEvent {
  if (!value || typeof value !== 'object') return false;
  const event = value as Partial<DiagnosticEvent>;
  return (event.kind === 'main-process' || event.kind === 'renderer' || event.kind === 'runtime')
    && (event.outcome === 'recovered' || event.outcome === 'restart-scheduled' || event.outcome === 'failed')
    && typeof event.occurredAt === 'string';
}

async function readLedger(): Promise<DiagnosticEvent[]> {
  try {
    const parsed = JSON.parse(await fs.readFile(ledgerPath(), 'utf8')) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isDiagnosticEvent) : [];
  } catch {
    return [];
  }
}

function retainedEvents(events: readonly DiagnosticEvent[], now = Date.now()): DiagnosticEvent[] {
  const oldest = now - DIAGNOSTIC_RETENTION_POLICY.crashLedger.maximumAgeDays * 24 * 60 * 60 * 1000;
  return events
    .filter((event) => {
      const occurredAt = Date.parse(event.occurredAt);
      return Number.isFinite(occurredAt) && occurredAt >= oldest && occurredAt <= now;
    })
    .slice(-DIAGNOSTIC_RETENTION_POLICY.crashLedger.maximumEvents);
}

async function writeLedger(events: readonly DiagnosticEvent[]): Promise<void> {
  const destination = ledgerPath();
  const temporary = `${destination}.tmp`;
  await fs.mkdir(path.dirname(destination), { recursive: true });
  try {
    await fs.writeFile(temporary, `${JSON.stringify(events)}\n`, { encoding: 'utf8', mode: 0o600 });
    await fs.rename(temporary, destination);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => undefined);
    throw error;
  }
}

export async function recordDiagnosticEvent(kind: DiagnosticEventKind, outcome: DiagnosticEvent['outcome']): Promise<void> {
  const now = Date.now();
  const events = retainedEvents((await readLedger()).concat({ kind, outcome, occurredAt: new Date(now).toISOString() }), now);
  await writeLedger(events);
}

export async function recentDiagnosticEvents(): Promise<readonly DiagnosticEvent[]> {
  const stored = await readLedger();
  const retained = retainedEvents(stored);
  if (retained.length !== stored.length) await writeLedger(retained);
  return retained;
}
