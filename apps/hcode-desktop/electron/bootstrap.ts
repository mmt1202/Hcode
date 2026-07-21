import { app } from "electron";
import { installDesktopDiagnosticsAndRecovery } from "./diagnosticsRecovery.js";
import { prepareStrictRuntimeSupervisor } from "./strictRuntimeSupervisor.js";

const allowMultipleInstances = process.env.HCODE_DESKTOP_ALLOW_MULTIPLE_INSTANCES === "1";
const lockAcquired = allowMultipleInstances || app.requestSingleInstanceLock();

if (!lockAcquired) {
  app.quit();
} else {
  // main.ts already understands this flag; after bootstrap owns the lock, use it only
  // to prevent a second request in the same process. New OS processes do not inherit it.
  if (!allowMultipleInstances) process.env.HCODE_DESKTOP_ALLOW_MULTIPLE_INSTANCES = "1";
  installDesktopDiagnosticsAndRecovery();
  await prepareStrictRuntimeSupervisor();
  await import("./main.js");
}
