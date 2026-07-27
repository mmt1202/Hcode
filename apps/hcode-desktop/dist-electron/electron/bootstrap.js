import { app } from "electron";
import { installDesktopDiagnosticsAndRecovery } from "./diagnosticsRecovery.js";
import { installDesktopShortcuts } from "./desktopShortcuts.js";
import { installNativeAppearanceIpc } from "./nativeAppearance.js";
import { installSecureDataExportIpc } from "./secureDataExport.js";
import { prepareStrictRuntimeSupervisor } from "./strictRuntimeSupervisor.js";
import { installUserConfigurationIpc } from "./userConfiguration.js";
const allowMultipleInstances = process.env.HCODE_DESKTOP_ALLOW_MULTIPLE_INSTANCES === "1";
const lockAcquired = allowMultipleInstances || app.requestSingleInstanceLock();
if (!lockAcquired) {
    app.quit();
}
else {
    // main.ts already understands this flag; after bootstrap owns the lock, use it only
    // to prevent a second request in the same process. New OS processes do not inherit it.
    if (!allowMultipleInstances)
        process.env.HCODE_DESKTOP_ALLOW_MULTIPLE_INSTANCES = "1";
    installUserConfigurationIpc();
    installSecureDataExportIpc();
    installDesktopShortcuts();
    installNativeAppearanceIpc();
    installDesktopDiagnosticsAndRecovery();
    try {
        await prepareStrictRuntimeSupervisor();
    }
    catch (error) {
        // Do not turn a Runtime failure into a blank desktop process. The renderer must
        // still open so the user can inspect recovery state, export diagnostics, repair
        // Provider configuration, or explicitly reconnect an external app-server.
        console.error(`[hcode-desktop] strict Runtime startup failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
        // The strict supervisor may have already published a dynamically allocated
        // endpoint before its child process failed. Never pass that stale endpoint
        // to main.ts: it would make the renderer retry a port with no server behind
        // it. Let the established main-process lifecycle create a fresh bundled
        // Runtime instead.
        delete process.env.HCODE_APP_SERVER_WS_URL;
        process.env.HCODE_DESKTOP_MANAGE_APP_SERVER = "1";
    }
    await import("./main.js");
}
