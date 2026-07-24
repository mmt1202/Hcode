import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runtimeBuildOptions, stageHcodeRuntime } from "./stage-hcode-runtime.mjs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const desktopRoot = resolve(scriptDir, "..");
const repoRoot = resolve(desktopRoot, "..", "..");
const rustWorkspace = resolve(repoRoot, "codex-rs");
const cargoManifest = resolve(rustWorkspace, "Cargo.toml");
const options = runtimeBuildOptions();
const cargoArgs = [
  "build",
  "--manifest-path",
  cargoManifest,
  "--bin",
  "hcode",
  // The second binary is an internal engine staged beside HCode. Users should
  // build and run through the public HCode commands instead of invoking it.
  "--bin",
  "codex",
];

if (options.profile === "release") {
  cargoArgs.push("--release");
} else if (options.profile !== "debug") {
  cargoArgs.push("--profile", options.profile);
}

if (options.cargoTarget) {
  cargoArgs.push("--target", options.cargoTarget);
}

function runtimeEnvironment() {
  const env = {
    ...process.env,
    // Release is already non-incremental, but forcing this here also protects
    // custom runtime profiles from the Windows metadata encoder ICE.
    CARGO_INCREMENTAL: "0",
  };

  if (options.platform !== "win32") {
    return env;
  }

  const windowsFlags = [
    "-C link-arg=/STACK:8388608",
    "-C target-feature=+crt-static",
  ];
  if (options.arch === "arm64") {
    windowsFlags.push("-C link-arg=/arm64hazardfree");
  }
  env.RUSTFLAGS = [process.env.RUSTFLAGS?.trim(), ...windowsFlags]
    .filter(Boolean)
    .join(" ");
  return env;
}

const result = spawnSync(
  "cargo",
  cargoArgs,
  {
    cwd: rustWorkspace,
    env: runtimeEnvironment(),
    shell: process.platform === "win32",
    stdio: "inherit",
  },
);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

stageHcodeRuntime();
