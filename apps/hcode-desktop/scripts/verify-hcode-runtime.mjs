import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { binaryName, runtimeBuildOptions } from "./stage-hcode-runtime.mjs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const desktopRoot = resolve(scriptDir, "..");
const options = runtimeBuildOptions();
const platformDir = resolve(desktopRoot, "resources", "bin", `${options.platform}-${options.arch}`);
const manifestPath = resolve(desktopRoot, "resources", "bin", "runtime-manifest.json");

function sha256(path) {
  const hash = createHash("sha256");
  hash.update(readFileSync(path));
  return hash.digest("hex");
}

if (!existsSync(manifestPath)) throw new Error(`runtime manifest not found: ${manifestPath}`);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const expectedBinaries = ["hcode", "codex"].map((name) => binaryName(name, options.platform));

if (manifest.schemaVersion !== 2) throw new Error(`runtime manifest schema mismatch: expected 2, got ${manifest.schemaVersion}`);
if (manifest.platform !== options.platform || manifest.arch !== options.arch) {
  throw new Error(`runtime manifest mismatch: expected ${options.platform}/${options.arch}, got ${manifest.platform}/${manifest.arch}`);
}
if (!manifest.hashes || typeof manifest.hashes !== "object") throw new Error("runtime manifest does not contain SHA-256 evidence");

for (const binary of expectedBinaries) {
  const target = resolve(platformDir, binary);
  if (!existsSync(target)) throw new Error(`runtime binary missing: ${target}`);
  if (!manifest.binaries.includes(binary)) throw new Error(`runtime manifest does not list binary: ${binary}`);
  const actual = sha256(target);
  const expected = manifest.hashes[binary];
  if (typeof expected !== "string") throw new Error(`runtime manifest missing hash: ${binary}`);
  if (actual.toLowerCase() !== expected.toLowerCase()) throw new Error(`runtime hash mismatch for ${binary}: expected ${expected}, got ${actual}`);
}

console.log(`Verified HCode runtime: ${options.platform}/${options.arch} (${manifest.profile}) with SHA-256 evidence`);
