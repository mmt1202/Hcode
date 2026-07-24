import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");
const rustWorkspace = resolve(repoRoot, "codex-rs");
const action = process.argv[2] ?? "run";
const forwardedArgs = process.argv.slice(3);

const cargoCommands = {
  build: ["hcode-build"],
  check: ["hcode-check"],
  clean: ["clean"],
  "hooks-schema": ["run", "-p", "codex-hooks", "--bin", "write_hooks_schema_fixtures"],
  release: ["hcode-release"],
  run: ["hcode"],
  test: ["hcode-test"],
};

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: rustWorkspace,
    env: {
      ...process.env,
      // Keep local builds away from the rustc incremental metadata ICE seen on
      // Windows. The workspace Cargo config enforces the same policy.
      CARGO_INCREMENTAL: "0",
    },
    shell: process.platform === "win32",
    stdio: "inherit",
  });
  if (result.error) {
    console.error(`[hcode] failed to start ${command}: ${result.error.message}`);
    return 1;
  }
  return result.status ?? 1;
}

if (action === "doctor") {
  const checks = [
    ["rustup", ["show", "active-toolchain"]],
    ["rustc", ["--version", "--verbose"]],
    ["cargo", ["--version"]],
  ];
  let failed = false;
  for (const [command, args] of checks) {
    console.log(`\n[hcode] ${command} ${args.join(" ")}`);
    failed = run(command, args) !== 0 || failed;
  }
  console.log("\n[hcode] canonical commands:");
  console.log("  pnpm hcode:build");
  console.log("  pnpm hcode:run");
  console.log("  pnpm hcode:desktop");
  console.log("  pnpm hcode:package");
  process.exit(failed ? 1 : 0);
}

const cargoArgs = cargoCommands[action];
if (!cargoArgs) {
  console.error(`[hcode] unknown action: ${action}`);
  console.error("[hcode] supported actions: build, release, run, check, test, clean, doctor");
  process.exit(2);
}

const status = run("cargo", [...cargoArgs, ...forwardedArgs]);
if (status !== 0) {
  console.error("\n[hcode] command failed.");
  console.error("[hcode] after changing Rust versions, run `pnpm hcode:clean` once and retry.");
}
process.exit(status);
