# HCode Migration Planning Reference

## Source Signals

- Android: `AndroidManifest.xml`, `app/src/main/AndroidManifest.xml`, `build.gradle`, `build.gradle.kts`, `settings.gradle`, `settings.gradle.kts`, `Activity`, `Fragment`, `res`.
- React Native: `package.json` with `react-native`, root `index.js`, root `App.js`, root `App.tsx`, `screens`, `components`, `android`, `ios`.
- Flutter: `pubspec.yaml`, `lib/main.dart`, `lib/pages`, `lib/screens`, `lib/widgets`, `assets`.
- Mini Program: `app.json`, `project.config.json`, `pages`, `components`, `.wxml`, `.wxss`.
- Web/H5: `package.json`, `index.html`, `public/index.html`, `src/pages`, `src/views`, `src/router`, `src/api`, `src/store`.

## Target Mapping

| Source area | HarmonyOS target hint |
|---|---|
| Pages/screens/views | `entry/src/main/ets/pages/*.ets` |
| Components/widgets | `entry/src/main/ets/components/*.ets` |
| Routes/navigation/app.json | `entry/src/main/resources/base/profile/main_pages.json` |
| API/network/services | `entry/src/main/ets/api/*.ets` |
| State/store/provider/bloc/viewmodel | `entry/src/main/ets/state/*.ets` or module ViewModel |
| Assets/images/static files | `entry/src/main/resources/base/media` |

## Review Gates

- Confirm source stack before generating code.
- Confirm page entry order before writing `main_pages.json`.
- Confirm state ownership before translating stores to ArkUI decorators or ViewModels.
- Confirm native/plugin capability replacement before patching APIs.
- Confirm resource density, format, naming, and localization before copying files.

## Output Shape

A useful migration report should include:

- Source stack and detected features.
- Counted mappings by page, component, route, API, state, and resource.
- Risk level and manual review points.
- A task plan with source path counts and target hints.
- ArkTS/ArkUI skeletons as candidate file contents or patches only; applying them remains an explicit caller-approved action.
- Verification status that distinguishes static analysis from an executed, approved HarmonyOS module build.
