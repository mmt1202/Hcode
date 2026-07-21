# `codex-rs/apps/hcode-desktop` capability migration

The active HCode Desktop product is now `apps/hcode-desktop`. The legacy client remains in the repository temporarily as a read-only comparison source, but it is no longer an active pnpm workspace package, root-script target, or release-workflow target.

## Migrated capability matrix

| Capability | Target implementation | Runtime / persistence boundary |
| --- | --- | --- |
| Explicit Memory CRUD | `src/features/memory/memoryRuntime.ts`, `MemoryCenterPage.tsx` | `hcodeMemory/*`; explicit user writes only |
| Memory safe import/export | `MemoryCenterPage.tsx` | 4 MiB / 200 item limits, scope validation, field validation, second-pass redaction |
| Agent orchestration | `AgentOrchestrationPage.tsx` | real `thread/list`, `thread/resume`, existing approval handlers |
| Collaboration and RBAC | `CollaborationCenterPage.tsx` | `hcodeCollaboration/*`; explicit Team ID and Actor ID |
| Persistent notification inbox | `NotificationsCenterPage.tsx` | local durable inbox plus approval/runtime/automation reconciliation and pre-persistence redaction |
| Automation reliability | `ScheduledPage.tsx` | existing local CRUD/run plus `hcodeAutomation/state/read` and event export |
| Migration build feedback | `MigrationPage.tsx`, `src/features/migration/migrationRuntimeController.ts` | `hcodeMigration/buildFeedback`; patch candidates still require existing approvals |
| Crash/recovery/diagnostics | `electron/diagnosticsRecovery.ts` | local recovery state, bounded renderer recovery, consent-based redacted export |
| Strict Runtime supervision | `electron/strictRuntimeSupervisor.ts` | loopback allocation, port probe, manifest and SHA-256 verification, bounded restart window |
| Signed release engineering | `scripts/release/*`, release workflow | six target matrix, signature evidence, update manifests, rollback plans |

## Local validation

From the repository root, run one of these commands:

```text
pnpm --dir apps/hcode-desktop validate:migration
pnpm --dir apps/hcode-desktop validate:migration:runtime
pnpm --dir apps/hcode-desktop validate:migration:pack
```

The first command runs a frozen workspace install, TypeScript checks, Vitest, Renderer/Electron build, and release input preflight. The second also builds and verifies the staged HCode Runtime and its SHA-256 manifest. The third additionally creates an unpacked desktop package. Each run writes a JSON evidence file under `apps/hcode-desktop/electron/release/validation/`.

## Legacy-client retirement gates

Do not delete `codex-rs/apps/hcode-desktop` until all of these gates have recorded evidence:

1. `pnpm install --frozen-lockfile` succeeds with only `apps/hcode-desktop` active in the workspace.
2. `pnpm --dir apps/hcode-desktop typecheck` succeeds.
3. `pnpm --dir apps/hcode-desktop test` succeeds.
4. `pnpm --dir apps/hcode-desktop desktop:build` succeeds.
5. Windows x64 packaged startup verifies the staged `hcode.exe` SHA-256 and reaches app-server connected state.
6. Memory CRUD, safe import/export, Agent, collaboration, inbox, automation recovery, migration feedback, diagnostic export, manual Runtime restart, and upgrade checkpoint receive smoke-test evidence.
7. Release preflight succeeds for Windows x64/ARM64, macOS x64/ARM64, and Linux x64/ARM64.
8. No root script, active workspace entry, or release workflow targets the legacy client.

After these gates pass, remove the legacy directory in a separate deletion commit so the migration can be rolled back independently from repository cleanup.
