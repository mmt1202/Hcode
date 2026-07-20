import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { releaseRoot, requiredArgument, requireRegularFile, sha256 } from './release-lib.mjs';

const artifact = await requireRegularFile(requiredArgument('--artifact'), 'artifact whose signature will be verified');
const platform = requiredArgument('--platform');
if (!['win32', 'darwin', 'linux'].includes(platform)) throw new Error(`Unsupported signature platform: ${platform}`);

let verification;
let verifier;
let temporaryDirectory;
try {
  if (platform === 'win32') {
    verifier = 'Get-AuthenticodeSignature';
    verification = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$signature = Get-AuthenticodeSignature -LiteralPath $args[0]; if ($signature.Status -ne 'Valid') { Write-Error ('Authenticode status: ' + $signature.Status); exit 1 }; $signature.SignerCertificate.Thumbprint", artifact], { encoding: 'utf8', shell: false, windowsHide: true });
  } else if (platform === 'darwin') {
    temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), 'hcode-signature-'));
    const extraction = spawnSync('ditto', ['-x', '-k', artifact, temporaryDirectory], { encoding: 'utf8', shell: false });
    if (extraction.error || extraction.status !== 0) throw new Error(`Unable to inspect macOS update ZIP: ${extraction.error?.message ?? extraction.stderr.trim()}`);
    const applications = (await readdir(temporaryDirectory, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && entry.name.endsWith('.app'));
    if (applications.length !== 1) throw new Error(`Expected exactly one signed application in macOS update ZIP; found ${applications.length}`);
    verifier = 'codesign --verify --deep --strict';
    verification = spawnSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', path.join(temporaryDirectory, applications[0].name)], { encoding: 'utf8', shell: false });
  } else {
    const detachedSignature = await requireRegularFile(requiredArgument('--detached-signature'), 'detached Linux artifact signature');
    const expectedFingerprint = requiredArgument('--signer-fingerprint').replace(/\s/g, '').toUpperCase();
    if (!/^(?:[A-F0-9]{40}|[A-F0-9]{64})$/.test(expectedFingerprint)) throw new Error('Linux signer fingerprint must be a full 40- or 64-character hexadecimal fingerprint');
    verifier = `gpg --verify (${expectedFingerprint})`;
    verification = spawnSync('gpg', ['--batch', '--status-fd', '1', '--verify', detachedSignature, artifact], { encoding: 'utf8', shell: false });
    if (verification.error || verification.status !== 0) {
      throw new Error(`Linux detached signature verification failed: ${verification.error?.message ?? verification.stderr?.trim() ?? 'unknown gpg failure'}`);
    }
    const validFingerprint = /^\[GNUPG:\] VALIDSIG ([A-F0-9]{40,64})\b/m.exec(verification.stdout)?.[1];
    if (validFingerprint !== expectedFingerprint) throw new Error('Linux detached signature is not from the expected full signer fingerprint');
  }
  if (verification.error || verification.status !== 0) {
    throw new Error(`Artifact signature verification failed: ${verification.error?.message ?? verification.stderr.trim()}`);
  }
} finally {
  if (temporaryDirectory) await rm(temporaryDirectory, { recursive: true, force: true });
}

const evidence = {
  schemaVersion: 1,
  status: 'verified',
  platform,
  artifact,
  artifactSha256: await sha256(artifact),
  verifier,
  verifiedAt: new Date().toISOString(),
};
const evidenceDirectory = path.join(releaseRoot, 'signature-evidence');
await mkdir(evidenceDirectory, { recursive: true });
const output = path.join(evidenceDirectory, `${path.basename(artifact)}.signature.json`);
await writeFile(output, `${JSON.stringify(evidence, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
console.log(output);
