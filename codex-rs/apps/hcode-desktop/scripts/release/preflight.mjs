import { readFile } from 'node:fs/promises';
import { appRoot, argument, requireReadable, targetFor } from './release-lib.mjs';

const platform = argument('--platform');
const arch = argument('--arch');
if (!platform || !arch) throw new Error('Usage: preflight.mjs --platform <platform> --arch <arch>');
const target = targetFor(platform, arch);
const signingRequired = process.env.HCODE_RELEASE_SIGNING === 'true';
if (!['true', 'false', undefined].includes(process.env.HCODE_RELEASE_SIGNING)) {
  throw new Error('HCODE_RELEASE_SIGNING must be exactly true or false when set');
}
const requiredEnv = platform === 'win32'
  ? ['WIN_CSC_LINK']
  : platform === 'darwin'
    ? ['CSC_LINK', 'APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID']
    : [];

if (signingRequired) {
  const missing = requiredEnv.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Release signing is enabled but required secure environment references are absent: ${missing.join(', ')}`);
}

const packageJson = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(packageJson.version)) {
  throw new Error(`package.json has an invalid release version: ${packageJson.version}`);
}
await requireReadable(new URL('../../electron/release/NOTICE.md', import.meta.url), 'release NOTICE');
await requireReadable(new URL('../../../../../LICENSE', import.meta.url), 'repository license');
await requireReadable(new URL('../../../../../NOTICE', import.meta.url), 'repository notice');
await requireReadable(new URL('../../electron/release/lifecycle-preflight.json', import.meta.url), 'lifecycle preflight contract');
const builderConfig = await readFile(new URL('../../electron-builder.config.cjs', import.meta.url), 'utf8');
if (!builderConfig.includes('deleteAppDataOnUninstall: false') || !builderConfig.includes("include: 'packaging/installer.nsh'")) {
  throw new Error('Installer configuration does not preserve user data by default or lacks the explicit uninstall contract');
}
console.log(JSON.stringify({
  status: 'inputs-preflight-passed',
  platform,
  arch,
  target: target.triple,
  version: packageJson.version,
  signing: signingRequired ? 'credentials-referenced-not-verified' : 'disabled',
  appRoot,
}));
