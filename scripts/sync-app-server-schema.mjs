import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = resolve(repoRoot, "codex-rs/app-server-protocol/schema/typescript");
const targetDir = resolve(repoRoot, "apps/hcode-desktop/src/generated/app-server");

if (!existsSync(sourceDir)) {
  throw new Error(`Schema source not found: ${sourceDir}`);
}

rmSync(targetDir, { force: true, recursive: true });
mkdirSync(targetDir, { recursive: true });
cpSync(sourceDir, targetDir, { recursive: true });
