import { installDesktopDiagnosticsAndRecovery } from "./diagnosticsRecovery.js";
import { prepareStrictRuntimeSupervisor } from "./strictRuntimeSupervisor.js";

installDesktopDiagnosticsAndRecovery();
await prepareStrictRuntimeSupervisor();
await import("./main.js");
