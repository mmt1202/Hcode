# Harmony Runtime Mature

Export-only HarmonyOS runtime workbench for a host integration to mount. Create a controller with the existing app-server method facade and render `HarmonyRuntimeWorkbench` with the selected workspace path.

The module calls `hcodeProject/analyze`, `hcodeTools/detect`, `hcodeTools/buildCommand`, `hcodeDiagnostics/summarize`, `hcodeMigration/plan`, and `hcodeMigration/generate`. It never calls `commandExec`, Electron, shell APIs, or device APIs directly. `onCommandReady` receives a real command plan; the host must route it into the existing approval/exec surface.

Missing workspace, tool discovery, device evidence, build output, and AppGallery verification are intentionally rendered as `unavailable` or `notExecuted`; no runtime output is invented.
