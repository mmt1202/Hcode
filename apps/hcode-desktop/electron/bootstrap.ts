import { app } from "electron";
import { installDesktopDiagnosticsAndRecovery } from "./diagnosticsRecovery.js";
import { installDesktopShortcuts } from "./desktopShortcuts.js";
import { installNativeAppearanceIpc } from "./nativeAppearance.js";
import { prepareStrictRuntimeSupervisor } from "./strictRuntimeSupervisor.js";
import { installUserConfigurationIpc } from "./userConfiguration.js";

const allowMultipleInstances = process.env.HCODE_DESKTOP_ALLOW_MULTIPLE_INSTANCES === "1";
const lockAcquired = allowMultipleInstances || app.requestSingleInstanceLock();

if (!lockAcquired) {
  app.quit();
} else {
  // main.ts already understands this flag; after bootstrap owns the lock, use it only
  // to prevent a second request in the same process. New OS processes do not inherit it.
  if (!allowMultipleInstances) process.env.HCODE_DESKTOP_ALLOW_MULTIPLE_INSTANCES = "1";
  installUserConfigurationIpc();
  installDesktopShortcuts();
  installNativeAppearanceIpc();
  installDesktopDiagnosticsAndRecovery();
  try {
    await prepareStrictRuntimeSupervisor();
  } catch (error) {
    // Do not turn a Runtime failure into a blank desktop process. The renderer must
    // still open so the user can inspect recovery state, export diagnostics, repair
    // Provider configuration, or explicitly reconnect an external app-server.
    console.error(`[hcode-desktop] strict Runtime startup failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
    process.env.HCODE_DESKTOP_MANAGE_APP_SERVER = "0";
  }
  await import("./main.js");
}
