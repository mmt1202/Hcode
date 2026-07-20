import { createHash } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(import.meta.dirname, '..');
const valueAfter = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
};
const expectedPlatform = valueAfter('--platform', process.platform);
const expectedArch = valueAfter('--arch', process.arch);
const expectedProfile = valueAfter('--profile', process.env.HCODE_RUNTIME_PROFILE ?? 'release');
const runtimeRoot = path.join(root, 'build', 'runtime', 'current');
const manifest = JSON.parse(await readFile(path.join(runtimeRoot, 'runtime-manifest.json'), 'utf8'));
if (
  manifest.schemaVersion !== 2
  || manifest.platform !== expectedPlatform
  || manifest.arch !== expectedArch
  || manifest.profile !== expectedProfile
  || manifest.listenOwnership !== 'desktop-managed'
  || manifest.appServerTransport !== 'websocket-loopback'
) {
  throw new Error(`Runtime manifest mismatch: expected ${expectedPlatform}/${expectedArch}, got ${manifest.platform}/${manifest.arch}`);
}
if (!['debug', 'release'].includes(manifest.profile)) throw new Error(`Unsupported runtime profile: ${manifest.profile}`);
const executable = path.resolve(runtimeRoot, manifest.executable);
if (!executable.startsWith(`${path.resolve(runtimeRoot)}${path.sep}`)) throw new Error('Runtime executable escapes staging root');
await access(executable);
const digest = createHash('sha256').update(await readFile(executable)).digest('hex');
if (digest !== manifest.sha256) throw new Error('Runtime checksum does not match runtime-manifest.json');
console.log(`Verified ${manifest.version} (${manifest.profile}) for ${manifest.platform}/${manifest.arch}`);
