import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runtimeBuildOptions, stageHcodeRuntime } from "./stage-hcode-runtime.mjs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const desktopRoot = resolve(scriptDir, "..");
const repoRoot = resolve(desktopRoot, "..", "..");
const cargoManifest = resolve(repoRoot, "codex-rs", "Cargo.toml");
const options = runtimeBuildOptions();
const cargoArgs = [
  "build",
  "--manifest-path",
  cargoManifest,
  "-p",
  "codex-hcode-cli",
  // `codex-cli` 是 HCode 内部引擎，由 hcode 拉起，不作为独立入口分发给用户。
  "-p",
  "codex-cli",
];

if (options.profile === "release") {
  cargoArgs.push("--release");
} else if (options.profile !== "debug") {
  cargoArgs.push("--profile", options.profile);
}

if (options.cargoTarget) {
  cargoArgs.push("--target", options.cargoTarget);
}

const result = spawnSync(
  "cargo",
  cargoArgs,
  {
    shell: process.platform === "win32",
    stdio: "inherit",
  },
);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

stageHcodeRuntime();
