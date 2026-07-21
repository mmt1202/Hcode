import { app } from "electron";
import { installDesktopDiagnosticsAndRecovery } from "./diagnosticsRecovery.js";
import { prepareStrictRuntimeSupervisor } from "./strictRuntimeSupervisor.js";

const allowMultipleInstances = process.env.HCODE_DESKTOP_ALLOW_MULTIPLE_INSTANCES === "1";
const lockAcquired = allowMultipleInstances || app.requestSingleInstanceLock();

if (!lockAcquired) {
  app.quit();
} else {
  installDesktopDiagnosticsAndRecovery();
  await prepareStrictRuntimeSupervisor();
  await import("./main.js");
}
