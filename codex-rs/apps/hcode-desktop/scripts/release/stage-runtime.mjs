import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { argument, codexRoot, requireRegularFile, stagedRuntimeRoot, targetFor } from './release-lib.mjs';

const platform = argument('--platform');
const arch = argument('--arch');
if (!platform || !arch) throw new Error('Usage: stage-runtime.mjs --platform <platform> --arch <arch> [--runtime <absolute-path>]');
const target = targetFor(platform, arch);
const explicitRuntime = argument('--runtime', process.env.HCODE_RELEASE_RUNTIME);
const source = explicitRuntime
  ? path.resolve(explicitRuntime)
  : path.join(codexRoot, 'target', target.triple, 'release', target.executable);
const runtime = await requireRegularFile(source, 'target-specific app-server runtime');
if (path.basename(runtime) !== target.executable) throw new Error(`Runtime filename must be ${target.executable} for ${platform}/${arch}`);

const versionResult = spawnSync(runtime, ['--version'], { encoding: 'utf8', shell: false, windowsHide: true });
if (versionResult.error || versionResult.status !== 0 || !versionResult.stdout.trim()) {
  throw new Error(`Runtime version probe failed: ${versionResult.error?.message ?? versionResult.stderr.trim()}`);
}

await rm(stagedRuntimeRoot, { recursive: true, force: true });
await mkdir(path.join(stagedRuntimeRoot, 'bin'), { recursive: true });
const destination = path.join(stagedRuntimeRoot, 'bin', target.executable);
await copyFile(runtime, destination);
const bytes = await readFile(destination);
const manifest = {
  schemaVersion: 2,
  product: 'HCode Coding Runtime',
  platform,
  arch,
  target: target.triple,
  profile: 'release',
  executable: `bin/${target.executable}`,
  version: versionResult.stdout.trim(),
  sha256: createHash('sha256').update(bytes).digest('hex'),
  listenOwnership: 'desktop-managed',
  appServerTransport: 'websocket-loopback',
  stagedAt: new Date().toISOString(),
};
await writeFile(path.join(stagedRuntimeRoot, 'runtime-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Staged verified ${manifest.version} for ${platform}/${arch} (${target.triple})`);
