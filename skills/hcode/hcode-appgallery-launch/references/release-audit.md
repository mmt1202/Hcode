# AppGallery Release Audit

## Identity and compatibility

- Bundle name/application identifier is stable and consistent across app/module/build configuration.
- Version code and version name are release-appropriate and internally consistent.
- Compile/compatible/target API settings match the intended device and distribution scope.
- Module type, abilities, skills, routes, device types, and entry points are intentional.

## Security and privacy

- Every permission has a source-backed purpose; sensitive permissions have appropriate user-facing explanation and runtime handling.
- Network security, cleartext traffic, domains, WebView navigation, JavaScript bridges, and certificate handling are reviewed.
- No secrets, tokens, signing private keys, test credentials, debug hosts, or personal data are committed or bundled.
- Data collection, storage, sharing, deletion, account, and privacy entry points are identifiable for human policy review.

## Product quality

- Icons, labels, screenshots source assets, themes, dark mode, localization, font scale, RTL, and accessibility are checked where applicable.
- Loading, empty, error, offline, permission-denied, upgrade, and first-run states are implemented.
- Background tasks, notifications, media, WebView, and device capabilities have lifecycle and failure handling.

## Build and artifact

- Dependencies resolve from intended registries without local-only paths.
- Release hvigor task succeeds through Codex approval/exec.
- Output is a release HAP/App Pack from the intended product/flavor and architecture.
- Signing configuration references are present, but private key contents are never inspected or emitted.
- Artifact path, size, checksum if available, build command, and build time are recorded as evidence.

## Result format

For each item output: `PASS|WARN|BLOCK|N/A`, check name, evidence path, concise finding, and required owner/action. End with build result, artifact evidence, source fixes applied, and external AppGallery Connect steps still required.
