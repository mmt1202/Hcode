# ArkTS Error Patterns

## Inputs To Collect

- hvigor stderr/stdout around the first ArkTS error.
- The file and line from `ArkTS:ERROR File: ...`.
- Nearby imports, type declarations, decorators, and component state fields.
- The owning module's `oh-package.json5`, `build-profile.json5`, and `module.json5` only when the error mentions dependency, SDK, or build configuration.

## Classification

### Strict ArkTS Shape Errors

Signals:

- untyped object literals.
- missing property on inferred object type.
- dynamic object reshaping.
- implicit `any`-like escape attempts.

Fix by defining an explicit `interface` or `class`, initializing all required fields, and avoiding mutation that changes the object shape after creation.

### Import And Symbol Errors

Signals:

- `Cannot find name`.
- `Cannot find module`.
- renamed file or moved module path.

Fix imports first. If the symbol is project-local, inspect the exporting file before creating a replacement. Do not create duplicate utility functions when the project already has the symbol.

### Decorator And State Errors

Signals:

- mutation of `@Prop`.
- invalid decorator pairing.
- state value not updating in a child component.

Use the ArkUI state skill for ownership decisions. Keep child inputs read-only unless two-way binding is intended.

### Lifecycle Errors

Signals:

- controller or resource used before initialization.
- async callback mutates disappeared component.
- missing cleanup in `aboutToDisappear`.

Fix by moving initialization to the correct lifecycle point and guarding async completion with ownership/liveness checks when needed.

### hvigor Configuration Errors

Signals:

- missing `@ohos/hvigor-ohos-plugin`.
- malformed `hvigorfile.ts`.
- SDK version mismatch in `build-profile.json5`.

Fix configuration only after confirming the generated DevEco scaffold pattern for the target SDK. Do not hand-roll broad build config rewrites.

## Output Shape

When reporting a fix, include:

- Root cause category.
- Primary file and line.
- Minimal patch plan.
- Verification command, usually hvigor build or strict check through approved execution.
