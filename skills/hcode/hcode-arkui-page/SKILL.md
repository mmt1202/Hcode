---
name: hcode-arkui-page
description: Build or refactor production HarmonyOS/OpenHarmony ArkUI pages and reusable ArkTS components in .ets files. Use for page layout, Navigation/router structure, responsive breakpoints, state ownership, lists, forms, loading/error/empty states, accessibility, previews, or converting a product design into ArkUI without introducing Web wrappers.
---

# HCode ArkUI Page

## Workflow

1. Read `module.json5`, page route configuration, neighboring `.ets` pages, shared components, resources, and project conventions before editing.
2. Load `references/page-architecture.md` when choosing page structure, state ownership, navigation, or responsive layout.
3. Model UI state explicitly. Keep page-owned state local; move shared business state into the project’s existing ViewModel/store pattern.
4. Build semantic ArkUI components with stable keys, resource references, complete loading/error/empty/content states, and keyboard/accessibility behavior where supported.
5. Reuse project tokens and components. Do not introduce a second design system or a WebView implementation for native UI.
6. Apply changes through the existing Codex patch/approval path, then verify with the narrowest applicable hvigor task.

## Rules

- Use typed ArkTS; avoid `any`, untyped object literals, dynamic property injection, and JavaScript-only patterns.
- Keep `build()` readable by extracting meaningful components, not one-line wrappers.
- Avoid broad state invalidation inside large lists. Use stable item identity and isolate frequently changing state.
- Keep dimensions and strings in resources when the project already follows resource-based styling.
- Preserve SafeArea, orientation, window-size, font-scale, dark-mode, localization, and RTL behavior relevant to the requirement.
- Do not invent backend data. Represent unavailable integrations as explicit states and interfaces.

## References

- `references/page-architecture.md`: page composition, state, navigation, responsiveness, performance, and verification checklist.
