import { app } from 'electron';
import { appendFileSync, chmodSync, existsSync, mkdirSync, renameSync, statSync, unlinkSync } from 'fs';
import * as path from 'path';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_WEIGHT: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const MAX_LOG_BYTES = 5 * 1024 * 1024;
const MAX_LOG_FILES = 5;
const MAX_RECORD_BYTES = 64 * 1024;
const MAX_VALUE_DEPTH = 8;
const MAX_COLLECTION_ENTRIES = 200;
const SECRET_KEYS = /(api[-_]?key|authorization|password|passwd|secret|token|cookie|credential|session)/i;

function configuredLevel(): LogLevel {
  const value = process.env.HCODE_LOG_LEVEL?.toLowerCase();
  return value === 'debug' || value === 'warn' || value === 'error' ? value : 'info';
}

function logsDirectory(): string {
  return path.join(app.getPath('userData'), 'logs');
}

function redactString(value: string): string {
  let result = value
    .replace(/Bearer\s+[A-Za-z0-9._~+\/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:api_?key|access_?token|refresh_?token|token|secret|code|session)=)[^&#\s]+/gi, '$1[REDACTED]')
    .replace(/("?(?:api[-_]?key|authorization|password|passwd|secret|client_?secret|access_?token|refresh_?token|token|cookie|credential|session)"?\s*[:=]\s*)"?[^",\s}]+"?/gi, '$1[REDACTED]');
  for (const [key, secret] of Object.entries(process.env)) {
    if (SECRET_KEYS.test(key) && secret && secret.length >= 6) result = result.split(secret).join('[REDACTED]');
  }
  return result;
}

function truncate(value: string, maxLength = MAX_RECORD_BYTES / 2): string {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength)}...[TRUNCATED]`;
}

function safeValue(value: unknown, seen = new WeakSet<object>(), depth = 0): unknown {
  if (typeof value === 'string') return redactString(value);
  if (value instanceof Error) return {
    name: value.name,
    message: truncate(redactString(value.message)),
    stack: truncate(redactString(value.stack ?? '')),
  };
  if (!value || typeof value !== 'object') return value;
  if (depth >= MAX_VALUE_DEPTH) return '[MaxDepth]';
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) {
    const entries = value.slice(0, MAX_COLLECTION_ENTRIES).map((entry) => safeValue(entry, seen, depth + 1));
    if (value.length > entries.length) entries.push(`[${value.length - entries.length} more entries]`);
    return entries;
  }
  const sourceEntries = Object.entries(value as Record<string, unknown>);
  const entries = sourceEntries.slice(0, MAX_COLLECTION_ENTRIES).map(([key, entry]) => [
    key,
    SECRET_KEYS.test(key) ? '[REDACTED]' : safeValue(entry, seen, depth + 1),
  ]);
  if (sourceEntries.length > entries.length) entries.push(['_truncated', `${sourceEntries.length - entries.length} more entries`]);
  return Object.fromEntries(entries);
}

function rotateIfNeeded(file: string): void {
  if (!existsSync(file) || statSync(file).size < MAX_LOG_BYTES) return;
  const oldest = `${file}.${MAX_LOG_FILES - 1}`;
  if (existsSync(oldest)) unlinkSync(oldest);
  for (let index = MAX_LOG_FILES - 2; index >= 1; index -= 1) {
    const source = `${file}.${index}`;
    if (existsSync(source)) renameSync(source, `${file}.${index + 1}`);
  }
  renameSync(file, `${file}.1`);
}

export interface HcodeLogger {
  debug(message: string, details?: unknown): void;
  info(message: string, details?: unknown): void;
  warn(message: string, details?: unknown): void;
  error(message: string, details?: unknown): void;
  filePath(): string;
}

export function createLogger(scope: string): HcodeLogger {
  if (!/^[a-z0-9-]+$/i.test(scope)) throw new Error('Log scope must contain only letters, digits, and hyphens');
  const directory = logsDirectory();
  mkdirSync(directory, { recursive: true });
  const file = path.join(directory, `${scope}.log`);
  if (existsSync(file)) chmodSync(file, 0o600);
  const threshold = LEVEL_WEIGHT[configuredLevel()];
  const write = (level: LogLevel, message: string, details?: unknown) => {
    if (LEVEL_WEIGHT[level] < threshold) return;
    const record = {
      timestamp: new Date().toISOString(),
      level,
      scope,
      message: truncate(redactString(message)),
      ...(details === undefined ? {} : { details: safeValue(details) }),
    };
    let serialized = JSON.stringify(record);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_RECORD_BYTES) {
      serialized = JSON.stringify({ ...record, details: '[TRUNCATED: record exceeded 64 KiB]' });
    }
    try {
      rotateIfNeeded(file);
      appendFileSync(file, `${serialized}\n`, { encoding: 'utf8', mode: 0o600 });
    } catch (error) {
      console.error('[HCode logger] failed to write log', error);
    }
    const consoleMethod = level === 'debug' ? console.debug : level === 'info' ? console.info : level === 'warn' ? console.warn : console.error;
    consoleMethod(`[${scope}] ${record.message}`, details === undefined ? '' : safeValue(details));
  };
  return {
    debug: (message, details) => write('debug', message, details),
    info: (message, details) => write('info', message, details),
    warn: (message, details) => write('warn', message, details),
    error: (message, details) => write('error', message, details),
    filePath: () => file,
  };
}
