---
name: hcode-arkts-fix
description: Diagnose and repair HarmonyOS ArkTS/ArkUI compile errors, hvigor ArkTS diagnostics, strict ArkTS type errors, import path errors, decorator misuse, lifecycle mistakes, or requests to generate a safe patch for .ets/.ts Harmony code.
---

# HCode ArkTS Fix

## Workflow

1. Read the failing hvigor/ArkTS diagnostic, changed `.ets` files, and nearby module files.
2. Load `references/arkts-error-patterns.md` for error classification when the message involves strict ArkTS, decorators, imports, lifecycle, or hvigor output.
3. Prefer typed ArkTS fixes: explicit interfaces/classes, stable imports, no `any`, no dynamic object reshaping.
4. Generate the smallest patch that addresses the root cause and preserves module ownership.
5. State the expected verification command, usually module-level hvigor build or strict check. Do not run tools outside the existing approval/exec policy.

## Patch Rules

- Keep fixes local to the owning module unless the diagnostic proves a shared type/API is wrong.
- Use existing project utilities and naming conventions.
- Do not add dependencies to hide type errors.
- Do not silence diagnostics by deleting code unless the code is genuinely dead.
- When uncertain, explain the diagnostic, identify the likely file/line, and ask for the missing source/log instead of inventing behavior.

## References

- `references/arkts-error-patterns.md`: common HCode ArkTS/hvigor diagnostic categories.
