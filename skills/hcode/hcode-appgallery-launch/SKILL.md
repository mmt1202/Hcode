---
name: hcode-appgallery-launch
description: Audit and prepare HarmonyOS/OpenHarmony applications for AppGallery release. Use for release readiness, app.json5/module.json5 checks, bundle and version validation, permissions/privacy review, signing references, resource/localization/accessibility checks, HAP/App Pack build verification, or producing an evidence-based pass/warn/block launch checklist.
---

# HCode AppGallery Launch

## Workflow

1. Read application/module manifests, build profiles, package metadata, routes, resources, permission usage, network configuration, privacy surfaces, and release outputs.
2. Load `references/release-audit.md` and classify every check as pass, warning, blocked, or not applicable with an evidence path.
3. Cross-check declared permissions and capabilities against actual source use. Flag unexplained declarations and undeclared runtime use.
4. Check bundle identity, versioning, API compatibility, abilities, icons, labels, localization, accessibility, privacy disclosures, and release artifact configuration.
5. Run only approved project analysis and release-oriented hvigor tasks. Never read, print, copy, or upload private signing key contents.
6. Fix safe source/configuration issues through Codex patch approval. Keep certificate, account, legal, policy, and store-console actions as explicit user-owned blockers.
7. Produce a final pass/warn/block checklist with evidence, changes made, build result, artifact path, and remaining external actions.

## Rules

- Do not claim store compliance from file presence alone.
- Do not fabricate policy, privacy, copyright, age-rating, or regional declarations.
- Do not weaken permission, network, signing, or sandbox controls to make a build pass.
- Treat hard-coded secrets, debug endpoints, test accounts, private keys, and unsigned/debug artifacts as blockers.
- Distinguish source/configuration readiness from AppGallery Connect submission state.

## References

- `references/release-audit.md`: bounded evidence checklist for project and release artifact review.
