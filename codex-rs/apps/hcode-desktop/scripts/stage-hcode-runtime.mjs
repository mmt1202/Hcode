import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(import.meta.dirname, '..');
const workspace = path.resolve(root, '../..');
const valueAfter = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
};
const platform = valueAfter('--platform', process.platform);
const arch = valueAfter('--arch', process.arch);
const profile = valueAfter('--profile', process.env.HCODE_RUNTIME_PROFILE ?? 'release');
if (platform !== process.platform || arch !== process.arch) {
  throw new Error('stage-hcode-runtime.mjs stages only the current host target; use scripts/release/stage-runtime.mjs for an explicit release target');
}
if (!['debug', 'release'].includes(profile)) throw new Error(`Unsupported runtime profile: ${profile}`);
const executableName = platform === 'win32' ? 'codex.exe' : 'codex';
const explicit = process.env.HCODE_RUNTIME_BIN;
const source = explicit
  ? path.resolve(explicit)
  : path.join(workspace, 'target', profile, executableName);
const destination = path.join(root, 'build', 'runtime', 'current');

await rm(destination, { recursive: true, force: true });
await mkdir(path.join(destination, 'bin'), { recursive: true });
const target = path.join(destination, 'bin', executableName);
await copyFile(source, target);
const bytes = await readFile(target);
const versionResult = spawnSync(target, ['--version'], { encoding: 'utf8', windowsHide: true });
if (versionResult.error || versionResult.status !== 0) {
  throw new Error(`Runtime version probe failed for ${source}: ${versionResult.error?.message ?? versionResult.stderr}`);
}
const manifest = {
  schemaVersion: 2,
  product: 'HCode Coding Runtime',
  platform,
  arch,
  profile,
  executable: `bin/${executableName}`,
  version: versionResult.stdout.trim(),
  sha256: createHash('sha256').update(bytes).digest('hex'),
  listenOwnership: 'desktop-managed',
  appServerTransport: 'websocket-loopback',
  stagedAt: new Date().toISOString(),
};
await writeFile(path.join(destination, 'runtime-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Staged ${manifest.version} for ${platform}/${arch} from ${source}`);
