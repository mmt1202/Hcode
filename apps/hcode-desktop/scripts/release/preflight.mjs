import { readFile } from "node:fs/promises";
import path from "node:path";
import { appRoot, argument, repositoryRoot, requireReadable, stagedRuntimeRoot, targetFor } from "./release-lib.mjs";

const platform = argument("--platform", process.env.HCODE_DESKTOP_TARGET_PLATFORM ?? process.platform);
const arch = argument("--arch", process.env.HCODE_DESKTOP_TARGET_ARCH ?? process.arch);
const target = targetFor(platform, arch);
const signingRequired = process.env.HCODE_RELEASE_SIGNING === "true";
if (!["true", "false", undefined].includes(process.env.HCODE_RELEASE_SIGNING)) throw new Error("HCODE_RELEASE_SIGNING must be exactly true or false when set");

const requiredEnv = platform === "win32"
  ? ["WIN_CSC_LINK"]
  : platform === "darwin"
    ? ["CSC_LINK", "APPLE_ID", "APPLE_APP_SPECIFIC_PASSWORD", "APPLE_TEAM_ID"]
    : [];
if (signingRequired) {
  const missing = requiredEnv.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Release signing is enabled but required secure environment references are absent: ${missing.join(", ")}`);
}

const packageJson = JSON.parse(await readFile(path.join(appRoot, "package.json"), "utf8"));
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(packageJson.version)) throw new Error(`package.json has an invalid release version: ${packageJson.version}`);

await requireReadable(path.join(appRoot, "electron", "release", "NOTICE.md"), "release NOTICE");
await requireReadable(path.join(repositoryRoot, "LICENSE"), "repository license");
await requireReadable(path.join(repositoryRoot, "NOTICE"), "repository notice");
await requireReadable(path.join(appRoot, "electron", "release", "lifecycle-preflight.json"), "lifecycle preflight contract");
await requireReadable(path.join(appRoot, "packaging", "installer.nsh"), "Windows installer lifecycle contract");
await requireReadable(path.join(appRoot, "scripts", "stage-hcode-runtime.mjs"), "runtime staging script");
await requireReadable(path.join(appRoot, "scripts", "verify-hcode-runtime.mjs"), "runtime verification script");

const builderConfig = await readFile(path.join(appRoot, "electron-builder.config.cjs"), "utf8");
if (!builderConfig.includes("deleteAppDataOnUninstall: false") || !builderConfig.includes("packaging/installer.nsh")) {
  throw new Error("Installer configuration does not preserve user data by default or lacks the explicit uninstall contract");
}

console.log(JSON.stringify({
  status: "inputs-preflight-passed",
  platform,
  arch,
  target: target.triple,
  runtimeExecutables: target.executables,
  stagedRuntimeRoot,
  version: packageJson.version,
  signing: signingRequired ? "credentials-referenced-not-verified" : "disabled",
  appRoot,
}));
