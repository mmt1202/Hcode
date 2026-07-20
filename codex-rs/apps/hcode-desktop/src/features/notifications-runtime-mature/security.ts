const sensitiveKey = /(?:secret|token|password|credential|authorization|cookie|session|api[-_]?key)/i;
const userPath = /(?:[A-Za-z]:\\|\/(?:Users|home)\/)[^\s"']+/g;
const assignment = /\b(?:secret|token|password|credential|authorization|api[-_]?key)\s*[:=]\s*[^\s,;]+/gi;

export function safeSummary(value: unknown, fallback = '未提供安全摘要', maximumLength = 180): string {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  return value
    .replace(userPath, '[USER_PATH]')
    .replace(assignment, '[REDACTED]')
    .replace(/Bearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .slice(0, maximumLength);
}

export function safeIdentifier(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !value || sensitiveKey.test(value)) return fallback;
  return value.replace(/[^A-Za-z0-9._:-]/g, '-').slice(0, 120);
}

export function safeCommandSummary(command: unknown): string | undefined {
  if (typeof command !== 'string' || !command.trim()) return undefined;
  const executable = command.trim().split(/\s+/)[0];
  const safeExecutable = safeSummary(executable, 'command', 48);
  return `${safeExecutable} · 参数已隐藏`;
}

export function safePathSummary(path: unknown): string | undefined {
  if (typeof path !== 'string' || !path) return undefined;
  const name = path.split(/[\\/]/).filter(Boolean).pop();
  return name ? `[PATH]/${safeSummary(name, 'item', 64)}` : '[PATH]';
}
