import type { EnvironmentVariable, SecretReference } from './types';

const SENSITIVE_ASSIGNMENT = /^(\s*(?:[A-Za-z0-9_.-]*?(?:api[_-]?key|secret|token|password|credential)[A-Za-z0-9_.-]*)\s*=\s*)(.*)$/i;
const REDACTED = '<已隐藏>';

export function redactProviderConfig(configToml: string): string {
  return configToml.split('\n').map((line) => {
    const match = line.match(SENSITIVE_ASSIGNMENT);
    if (!match || /(?:env|ref)\s*=\s*$/i.test(match[1])) return line;
    const value = match[2].trim().replace(/^['"]|['"]$/g, '');
    if (value.startsWith('${') || value.startsWith('secret://')) return line;
    return `${match[1]}"${REDACTED}"`;
  }).join('\n');
}

export function isProviderConfigSafeToWrite(configToml: string): boolean {
  if (configToml.includes(REDACTED)) return false;
  return !configToml.split('\n').some((line) => {
    const match = line.match(SENSITIVE_ASSIGNMENT);
    if (!match) return false;
    if (/(?:env|ref)\s*=\s*$/i.test(match[1])) return false;
    const value = match[2].trim().replace(/^['"]|['"]$/g, '');
    return value !== '' && !value.startsWith('${') && !value.startsWith('secret://');
  });
}

export function normalizeSecretReferences(secrets: SecretReference[]): SecretReference[] {
  const seen = new Set<string>();
  return secrets.map((secret) => ({
    namespace: secret.namespace.trim() || 'default',
    key: secret.key.trim(),
    envVar: secret.envVar.trim(),
  })).filter((secret) => {
    const id = `${secret.namespace}:${secret.key}`;
    if (!secret.key || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function environmentIsSafe(variables: EnvironmentVariable[]): boolean {
  return variables.every((variable) => {
    if (!/(key|secret|token|password|credential)/i.test(variable.name)) return true;
    return variable.value == null && Boolean(variable.secretRef?.key);
  });
}
