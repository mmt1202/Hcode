import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { argument, requireReadable, sha256, stagedRuntimeRoot, targetFor } from './release-lib.mjs';

const platform = argument('--platform');
const arch = argument('--arch');
if (!platform || !arch) throw new Error('Usage: verify-release-inputs.mjs --platform <platform> --arch <arch>');
const target = targetFor(platform, arch);
const manifestPath = path.join(stagedRuntimeRoot, 'runtime-manifest.json');
await requireReadable(manifestPath, 'staged runtime manifest');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const expectedKeys = ['appServerTransport', 'arch', 'executable', 'listenOwnership', 'platform', 'product', 'profile', 'schemaVersion', 'sha256', 'stagedAt', 'target', 'version'];
if (Object.keys(manifest).sort().join('\0') !== expectedKeys.sort().join('\0')) {
  throw new Error('Runtime manifest contains missing or unexpected fields');
}
if (
  manifest.schemaVersion !== 2
  || manifest.product !== 'HCode Coding Runtime'
  || manifest.platform !== platform
  || manifest.arch !== arch
  || manifest.target !== target.triple
  || manifest.profile !== 'release'
  || manifest.listenOwnership !== 'desktop-managed'
  || manifest.appServerTransport !== 'websocket-loopback'
) {
  throw new Error(`Runtime manifest does not exactly match ${platform}/${arch}/${target.triple}`);
}
if (typeof manifest.version !== 'string' || !manifest.version.trim() || !Number.isFinite(Date.parse(manifest.stagedAt))) {
  throw new Error('Runtime manifest version or staging timestamp is invalid');
}
const executable = path.resolve(stagedRuntimeRoot, manifest.executable ?? '');
if (!executable.startsWith(`${path.resolve(stagedRuntimeRoot)}${path.sep}`)) throw new Error('Runtime executable escapes its staging root');
await requireReadable(executable, 'staged runtime executable');
if (!/^[a-f0-9]{64}$/.test(manifest.sha256) || await sha256(executable) !== manifest.sha256) throw new Error('Staged runtime checksum does not match its manifest');
console.log(`Verified release inputs for ${platform}/${arch}; no package artifact has been created by this command.`);
