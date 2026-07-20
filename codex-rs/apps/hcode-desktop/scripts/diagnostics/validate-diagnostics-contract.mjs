import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const retention = JSON.parse(await readFile(new URL('../../electron/diagnostics/retention-policy.cts', import.meta.url), 'utf8').then((source) => {
  if (!source.includes("telemetry: { upload: 'disabled'")) throw new Error('Diagnostics telemetry must remain disabled by default');
  if (!source.includes("'prompt'") || !source.includes("'file-content'") || !source.includes("userConsent: 'required-each-time'")) throw new Error('Diagnostics prohibited-content or consent policy is incomplete');
  return '{"status":"policy-source-validated"}';
}));
if (root.protocol !== 'file:') throw new Error('Unexpected diagnostics script location');
const exportSource = await readFile(new URL('../../electron/diagnostics/export.cts', import.meta.url), 'utf8');
for (const requiredBoundary of ['AUTHORIZATION_LIFETIME_MS', 'consumeAuthorization', 'authorizations.delete', 'metadataOnlySnapshot']) {
  if (!exportSource.includes(requiredBoundary)) throw new Error(`Diagnostics export boundary is missing: ${requiredBoundary}`);
}
console.log(retention.status);
