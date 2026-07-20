---
name: hcode-migration
description: Use when planning Android, React Native, Flutter, Mini Program, Web/H5, or mixed mobile source project migration to HarmonyOS/OpenHarmony, including page/component/route/API/state/resource mapping, migration reports, risk review, and HCode migration skeleton planning.
---

# HCode Migration

## Workflow

1. Identify the source stack from root files, package metadata, app entries, pages, routes, API layers, state stores, and resources.
2. Load `references/migration-planning.md` when the task involves migration planning, risk review, or target HarmonyOS path mapping.
3. Generate a migration plan before patching: pages, components, routes, API layer, state ownership, resources, and manual review points.
4. Return generated HarmonyOS output only as reviewable patch candidates or file contents; never write the selected target project directly.
5. Route state-heavy migrations through `hcode-arkui-state` before changing ArkUI state ownership.
6. State the verification path, usually `hcode migration plan`, project analysis, and an approved target module build.

## Rules

- Do not copy source framework code verbatim when platform semantics differ.
- Do not invent behavior for bridge plugins, native APIs, permissions, storage, media, or push/payment/map/share kits.
- Preserve source paths in the report so manual reviewers can trace every generated target hint.
- Treat Android native APIs, RN/Flutter plugins, complex state, missing route maps, and resources as manual review items.
- Do not report a HarmonyOS build as successful unless an approved target-module build actually ran and passed.
- Do not execute source or HarmonyOS tools outside the existing Codex approval/exec policy.

## References

- `references/migration-planning.md`: migration mapping and risk checklist.
