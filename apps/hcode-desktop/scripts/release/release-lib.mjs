import { createHash } from "node:crypto";
import { access, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
export const appRoot = path.resolve(scriptDirectory, "../..");
export const repositoryRoot = path.resolve(appRoot, "../..");
export const releaseRoot = path.join(appRoot, "electron", "release");
export const stagedRuntimeRoot = path.join(appRoot, "resources", "bin");

const TARGETS = {
  "win32/x64": { triple: "x86_64-pc-windows-msvc", executables: ["hcode.exe", "codex.exe"] },
  "win32/arm64": { triple: "aarch64-pc-windows-msvc", executables: ["hcode.exe", "codex.exe"] },
  "darwin/x64": { triple: "x86_64-apple-darwin", executables: ["hcode", "codex"] },
  "darwin/arm64": { triple: "aarch64-apple-darwin", executables: ["hcode", "codex"] },
  "linux/x64": { triple: "x86_64-unknown-linux-gnu", executables: ["hcode", "codex"] },
  "linux/arm64": { triple: "aarch64-unknown-linux-gnu", executables: ["hcode", "codex"] },
};

export function argument(name, fallback = undefined) {
  const index = process.argv.indexOf(name);
  if (index < 0) return fallback;
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`Missing value for ${name}`);
  return value;
}

export function requiredArgument(name) {
  const value = argument(name);
  if (!value) throw new Error(`Missing required argument ${name}`);
  return value;
}

export function targetFor(platform, arch) {
  const target = TARGETS[`${platform}/${arch}`];
  if (!target) throw new Error(`Unsupported release target ${platform}/${arch}`);
  return target;
}

export async function requireRegularFile(file, label) {
  const resolved = path.resolve(file);
  const details = await stat(resolved);
  if (!details.isFile()) throw new Error(`${label} is not a regular file: ${resolved}`);
  return resolved;
}

export async function sha512(file) {
  return createHash("sha512").update(await readFile(file)).digest("base64");
}

export async function sha256(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

export async function requireReadable(file, label) {
  try { await access(file); } catch { throw new Error(`${label} is missing: ${file}`); }
}

export function requireHttpsUrl(value, label) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error(`${label} must be a credential-free HTTPS base URL`);
  }
  return url.toString().replace(/\/$/, "");
}
