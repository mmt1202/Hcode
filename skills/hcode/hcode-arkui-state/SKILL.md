---
name: hcode-arkui-state
description: Review and fix HarmonyOS ArkUI component state, decorators, @State/@Prop/@Link/@ObjectLink usage, parent-child data flow, reactive update problems, and component lifecycle state bugs in .ets files.
---

# HCode ArkUI State

## Workflow

1. Identify the component boundary: parent, child, ViewModel/store, route parameters, and lifecycle hooks.
2. Load `references/state-decorators.md` when the issue involves decorators or reactive updates.
3. Keep child input read-only unless two-way binding is explicitly required.
4. Move shared mutable state to the owner or a stable store/ViewModel instead of duplicating it across components.
5. Prefer typed callbacks/events for child-to-parent updates.

## Fix Rules

- Preserve ArkUI component ownership and avoid global mutable escape hatches.
- Do not mutate `@Prop` directly in child components.
- Keep state initialization deterministic and lifecycle-safe.
- Avoid `any`, optional field mutation, and untyped object literals when strict ArkTS can model the shape.

## References

- `references/state-decorators.md`: HCode ArkUI state decorator decision guide.
