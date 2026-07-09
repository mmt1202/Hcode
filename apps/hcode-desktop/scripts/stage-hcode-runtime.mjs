import { chmodSync, copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const desktopRoot = resolve(scriptDir, "..");
const repoRoot = resolve(desktopRoot, "..", "..");

function argValue(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) {
    return null;
  }

  return process.argv[index + 1] ?? null;
}

function runtimePlatform() {
  return argValue("platform") ?? process.env.HCODE_DESKTOP_TARGET_PLATFORM ?? process.platform;
}

function runtimeArch() {
  return argValue("arch") ?? process.env.HCODE_DESKTOP_TARGET_ARCH ?? process.arch;
}

function runtimeProfile() {
  return argValue("profile") ?? process.env.HCODE_DESKTOP_RUNTIME_PROFILE ?? "release";
}

function runtimeCargoTarget() {
  return argValue("target") ?? process.env.HCODE_DESKTOP_CARGO_TARGET ?? null;
}

export function binaryName(name, platform) {
  return platform === "win32" ? `${name}.exe` : name;
}

function cargoBinaryPath(name, platform, profile, cargoTarget) {
  const targetDir = process.env.CARGO_TARGET_DIR
    ? resolve(process.env.CARGO_TARGET_DIR)
    : resolve(repoRoot, "codex-rs", "target");

  return cargoTarget
    ? resolve(targetDir, cargoTarget, profile, binaryName(name, platform))
    : resolve(targetDir, profile, binaryName(name, platform));
}

export function runtimeBuildOptions() {
  return {
    arch: runtimeArch(),
    cargoTarget: runtimeCargoTarget(),
    platform: runtimePlatform(),
    profile: runtimeProfile(),
  };
}

export function stageHcodeRuntime() {
  const { arch, cargoTarget, platform, profile } = runtimeBuildOptions();
  const binaries = ["hcode", "codex"];
  const targetDir = resolve(desktopRoot, "resources", "bin", `${platform}-${arch}`);
  mkdirSync(targetDir, { recursive: true });

  for (const name of binaries) {
    const source = cargoBinaryPath(name, platform, profile, cargoTarget);
    if (!existsSync(source)) {
      throw new Error(
        [
          `HCode runtime binary not found: ${source}`,
          "Build it first with:",
          profile === "release"
            ? "  pnpm --filter @hcode/desktop runtime:build"
            : "  pnpm --filter @hcode/desktop runtime:stage -- --profile debug",
        ].join("\n"),
      );
    }

    const target = resolve(targetDir, binaryName(name, platform));
    copyFileSync(source, target);
    if (platform !== "win32") {
      chmodSync(target, 0o755);
    }
    console.log(`Staged ${name} runtime: ${target}`);
  }

  writeFileSync(
    resolve(desktopRoot, "resources", "bin", "runtime-manifest.json"),
    `${JSON.stringify({
      arch,
      binaries: binaries.map((name) => binaryName(name, platform)),
      cargoTarget,
      platform,
      profile,
    }, null, 2)}\n`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  stageHcodeRuntime();
}
