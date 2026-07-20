# HCode 质量执行记录

- 生成时间（UTC）：2026-07-16T10:10:10.7601309Z
- 模式：`security`
- Git HEAD：`ccd1a29752c4357cb3bdb169ad29a8a4089e4c19`
- 声明：仅 `passed` / `failed` 表示本次实际执行；`not-run` 不代表通过。

| 需求 | 检查 | 状态 | 命令 |
|---|---|---|---|
| REL-017 | rel-017-typecheck | not-run | `pnpm --filter @hcode/desktop typecheck` |
| REL-018,NFR-005 | rel-018-desktop-tests | not-run | `pnpm --filter @hcode/desktop test` |
| REL-019 | rel-019-production-build | not-run | `pnpm --filter @hcode/desktop desktop:build` |
| REL-020,NFR-003 | rel-020-targeted-rust | not-run | `just test -p codex-hcode-harmony -p codex-hcode-provider -p codex-hcode-secrets -p codex-hcode-bot -p codex-hcode-docs -p codex-app-server -p codex-app-server-protocol` |

## 构建体积

状态：`not-run`。Bundle budget is evaluated only after an explicit production build.

## 安全静态审计

发现数：36。`review` 项必须由发布负责人确认上下文；`high` 项阻止发布。

## 性能

状态：`not-run`。Interactive startup, memory, timeline, search, diff, and index measurements require a clean target-host run. Record them with the performance checklist; this script never fabricates timings.