import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const appRoot = path.resolve(import.meta.dirname, '../..');
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const platformName = { win32: 'win', darwin: 'mac', linux: 'linux' }[process.platform];
if (!platformName || !['x64', 'arm64'].includes(process.arch)) {
  throw new Error(`Unsupported current packaging host: ${process.platform}/${process.arch}`);
}

function run(args) {
  const result = spawnSync(pnpm, args, { cwd: appRoot, stdio: 'inherit', shell: false, windowsHide: true });
  if (result.error || result.status !== 0) throw new Error(`Command failed: pnpm ${args.join(' ')} (${result.error?.message ?? result.status})`);
}

if (!process.argv.includes('--dir')) {
  run(['run', `package:${platformName}:${process.arch}`]);
} else {
  const profileIndex = process.argv.indexOf('--profile');
  const profile = profileIndex >= 0 ? process.argv[profileIndex + 1] : 'release';
  if (!['debug', 'release'].includes(profile)) throw new Error(`Unsupported runtime profile: ${profile}`);
  run(['run', 'release:preflight', '--', '--platform', process.platform, '--arch', process.arch]);
  run(['run', 'runtime:stage', '--', '--platform', process.platform, '--arch', process.arch, '--profile', profile]);
  run(['run', 'runtime:verify', '--', '--platform', process.platform, '--arch', process.arch, '--profile', profile]);
  run(['run', 'build']);
  run(['exec', 'electron-builder', '--config', 'electron-builder.config.cjs', '--dir', '--publish', 'never']);
}
