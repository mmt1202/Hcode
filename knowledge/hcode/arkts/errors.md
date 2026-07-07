# HCode ArkTS Error Knowledge

## Common Categories

- Strict type shape errors: define explicit interfaces/classes and avoid dynamic object reshaping.
- Symbol/import errors: inspect exports before creating replacements.
- Decorator errors: fix state ownership rather than weakening types.
- Lifecycle errors: align controller/resource use with component lifecycle.
- hvigor ArkTS errors: parse first meaningful `ArkTS:ERROR File:` location before later cascades.

## HCode Policy

- Prefer small patches with typed APIs.
- Do not add `any` as a default fix.
- Do not remove user-facing behavior to silence a compiler error.
- Always pair a proposed patch with a verification command.
