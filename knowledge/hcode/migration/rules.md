# HCode Migration Rules

## Principle

Migration is a planning-first workflow. HCode should identify source structure, map target HarmonyOS paths, and surface manual review points before writing code.

## Static Detection

- Prefer root-file and directory signals over executing source projects.
- Treat `package.json`, `pubspec.yaml`, Gradle files, manifests, `app.json`, and `index.html` as source stack evidence.
- Treat pages/screens/views, components/widgets, router/navigation files, API/service/network directories, state/store/provider/bloc/viewmodel directories, and assets/resources as migration buckets.

## HarmonyOS Target Hints

- Pages: `entry/src/main/ets/pages`.
- Components: `entry/src/main/ets/components`.
- Routes: `entry/src/main/resources/base/profile/main_pages.json`.
- API layer: `entry/src/main/ets/api`.
- State: `entry/src/main/ets/state` or module ViewModel ownership.
- Resources: `entry/src/main/resources/base/media`.

## Boundaries

- Do not execute migration tools without Codex approval/exec policy.
- Do not read or write model provider keys.
- Do not use Codex/OpenAI login as an HCode product login boundary.
- Do not copy Reasonix or source app code unless license and semantics are explicitly handled.
- Generated ArkTS/ArkUI must be returned as patch candidates or file contents. Migration analysis must not write a target project.
- Do not claim a build passed from analysis or skeleton generation; only report a build result after the approved module build executes.
