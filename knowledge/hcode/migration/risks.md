# HCode Migration Risks

## High Risk

- Unknown source stack: source structure is not reliable enough to generate code.
- Android native platform APIs: permissions, activities, services, receivers, storage, camera, maps, push, payment, and background work need HarmonyOS-specific replacements.

## Medium Risk

- React Native or Flutter bridge/plugin usage: native module semantics often need manual HarmonyOS implementation.
- Complex state management: Redux, provider, bloc, stores, and ViewModels need ArkUI ownership review.
- Missing route map: generated pages can be incomplete or in the wrong order.
- Resource migration: density, file names, formats, localization, and media memory behavior need review.

## Review Checklist

- List each source path behind a generated target hint.
- Separate skeleton generation from behavior migration.
- Keep manual review tasks visible in the migration report.
- Verify generated HarmonyOS code with project analysis and an approved module build.
- Treat analysis-only output as unbuilt; clearly preserve that status until a permitted build has executed.
