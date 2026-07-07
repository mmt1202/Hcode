# ArkUI State Decorators

## Ownership Decision

- `@State`: local mutable state owned by the component.
- `@Prop`: read-only child input from a parent.
- `@Link`: two-way binding when parent and child both intentionally mutate the same value.
- `@ObjectLink`: object-level linked state where object identity and field mutation semantics are intentional.
- Store/ViewModel: shared or cross-page state that outlives a single component.

## Review Checklist

1. Identify the single owner of each mutable value.
2. Confirm child components do not mutate `@Prop` directly.
3. Confirm list items use stable keys and do not hide state in transient builders.
4. Confirm async callbacks do not mutate stale component state after route changes.
5. Confirm route parameters are copied into owned state or ViewModel intentionally.

## Common Fixes

- Replace child `@Prop` mutation with a typed callback to the parent.
- Replace duplicated state fields with one owner plus props/callbacks.
- Move cross-component state into an existing store/ViewModel pattern.
- Initialize optional state explicitly when strict ArkTS can represent the shape.

## Avoid

- Converting everything to global state.
- Adding `any` to bypass a decorator mismatch.
- Replacing a targeted state fix with a full page rewrite.
