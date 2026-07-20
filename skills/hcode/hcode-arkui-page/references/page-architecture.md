# ArkUI Page Architecture

## Evidence to inspect

- `AppScope/app.json5`, module `module.json5`, route/page profile, and `build-profile.json5`
- Existing page and component naming, resource usage, theme tokens, navigation style, and state/store conventions
- API/service interfaces and generated models used by the page

## Composition

- Separate page orchestration, reusable visual components, and service/state adapters.
- Give `ForEach`/lazy list items stable keys derived from domain identity.
- Model loading, empty, error, offline, permission-denied, and content states explicitly.
- Keep dialogs, sheets, menus, and transient overlays owned by the smallest relevant component.

## State and lifecycle

- Use `@State` for page-local mutable state and the project’s supported parent/child decorators for ownership transfer.
- Do not duplicate a single source of truth across parent and child state.
- Pair subscriptions, timers, media controllers, and observers with lifecycle cleanup.
- Prevent stale async responses from overwriting newer state.

## Responsive and accessible behavior

- Adapt structure by available width instead of targeting one fixed device size.
- Preserve readable touch targets, semantic labels, focus order, font scaling, and contrast.
- Use resources for user-visible strings and dimensions when the project is resource-driven.

## Verification

1. Run the narrowest module hvigor build through Codex approval/exec.
2. Check route registration and module profile changes.
3. Exercise loading, error, empty, content, resize/orientation, dark mode, and back navigation.
4. Inspect hilog for lifecycle, state, WebView, media, and performance errors when relevant.
