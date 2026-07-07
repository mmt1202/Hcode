# HCode hvigor Knowledge

## Diagnostic Strategy

1. Capture stdout, stderr, and exit code.
2. Parse the first ArkTS file location when present.
3. Classify build configuration errors separately from source errors.
4. Keep execution behind Codex approval/execpolicy.

## Common Configuration Signals

- missing `@ohos/hvigor-ohos-plugin`.
- malformed `hvigorfile.ts`.
- SDK version mismatch in `build-profile.json5`.
- generated DevEco scaffold files are stale.
