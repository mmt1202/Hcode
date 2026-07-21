import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const desktopRoot = resolve(scriptDir, "..");
const repoRoot = resolve(desktopRoot, "..", "..");
const includeRuntime = process.argv.includes("--runtime");
const includePack = process.argv.includes("--pack");
const startedAt = new Date();
const steps = [];

function run(label, command, args, cwd = repoRoot) {
  const started = Date.now();
  process.stdout.write(`\n[validate] ${label}\n> ${command} ${args.join(" ")}\n`);
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    shell: process.platform === "win32",
    stdio: "inherit",
    windowsHide: true,
  });
  const record = {
    label,
    command: [command, ...args],
    cwd,
    durationMs: Date.now() - started,
    status: result.status,
    signal: result.signal,
    error: result.error?.message ?? null,
  };
  steps.push(record);
  if (result.error || result.status !== 0) {
    throw new Error(`${label} failed${result.error ? `: ${result.error.message}` : ` with exit code ${result.status}`}`);
  }
}

let failure = null;
try {
  run("Frozen workspace install", "pnpm", ["install", "--frozen-lockfile"]);
  run("Target desktop typecheck", "pnpm", ["--dir", "apps/hcode-desktop", "typecheck"]);
  run("Target desktop tests", "pnpm", ["--dir", "apps/hcode-desktop", "test"]);
  run("Renderer and Electron build", "pnpm", ["--dir", "apps/hcode-desktop", "desktop:build"]);
  run("Release input preflight", "node", ["apps/hcode-desktop/scripts/release/preflight.mjs"]);
  if (includeRuntime || includePack) {
    run("Build staged HCode runtime", "pnpm", ["--dir", "apps/hcode-desktop", "runtime:build"]);
    run("Verify staged Runtime manifest and SHA-256", "pnpm", ["--dir", "apps/hcode-desktop", "runtime:verify"]);
  }
  if (includePack) {
    run("Package unpacked desktop", "pnpm", ["--dir", "apps/hcode-desktop", "desktop:pack"]);
  }
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
}

const report = {
  schemaVersion: 1,
  branchExpectation: "feat/migrate-codex-desktop-capabilities",
  startedAt: startedAt.toISOString(),
  finishedAt: new Date().toISOString(),
  platform: process.platform,
  arch: process.arch,
  node: process.version,
  includeRuntime,
  includePack,
  success: failure === null,
  failure,
  steps,
};
const evidenceDir = resolve(desktopRoot, "electron", "release", "validation");
mkdirSync(evidenceDir, { recursive: true });
const evidencePath = resolve(evidenceDir, `migration-validation-${process.platform}-${process.arch}.json`);
writeFileSync(evidencePath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(`\n[validate] evidence: ${evidencePath}`);
if (failure) {
  console.error(`[validate] FAILED: ${failure}`);
  process.exit(1);
}
console.log("[validate] PASSED");
