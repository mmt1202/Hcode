import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { binaryName, runtimeBuildOptions } from "./stage-hcode-runtime.mjs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const desktopRoot = resolve(scriptDir, "..");
const options = runtimeBuildOptions();
const platformDir = resolve(
  desktopRoot,
  "resources",
  "bin",
  `${options.platform}-${options.arch}`,
);
const manifestPath = resolve(desktopRoot, "resources", "bin", "runtime-manifest.json");

if (!existsSync(manifestPath)) {
  throw new Error(`runtime manifest not found: ${manifestPath}`);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const expectedBinaries = ["hcode", "codex"].map((name) => binaryName(name, options.platform));

for (const binary of expectedBinaries) {
  const target = resolve(platformDir, binary);
  if (!existsSync(target)) {
    throw new Error(`runtime binary missing: ${target}`);
  }
}

if (manifest.platform !== options.platform || manifest.arch !== options.arch) {
  throw new Error(
    `runtime manifest mismatch: expected ${options.platform}/${options.arch}, got ${manifest.platform}/${manifest.arch}`,
  );
}

console.log(`Verified HCode runtime: ${options.platform}/${options.arch} (${manifest.profile})`);
