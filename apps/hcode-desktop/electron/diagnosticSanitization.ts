export type RuntimeDiagnosticState = {
  phase: "idle" | "starting" | "running" | "backoff" | "failed" | "stopped" | "external";
  wsUrl: string | null;
  pid: number | null;
  runtimePath: string | null;
  manifestPath: string | null;
  restartCountInWindow: number;
  lastError: string | null;
  lastExit: { code: number | null; signal: string | null; at: number } | null;
  integrity: {
    valid: boolean;
    issues: string[];
    sha256: string | null;
    expectedSha256: string | null;
  } | null;
};

export type DiagnosticRuntimeSupervisorSummary = {
  phase: RuntimeDiagnosticState["phase"];
  endpoint: { protocol: string; scope: "loopback" | "external" | "invalid" } | null;
  pid: number | null;
  runtimeConfigured: boolean;
  manifestConfigured: boolean;
  restartCountInWindow: number;
  lastError: string | null;
  lastExit: RuntimeDiagnosticState["lastExit"];
  integrity: RuntimeDiagnosticState["integrity"];
};

function endpointSummary(value: string | null): DiagnosticRuntimeSupervisorSummary["endpoint"] {
  if (!value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^\[|\]$/g, "").toLocaleLowerCase();
    return {
      protocol: url.protocol.replace(/:$/, ""),
      scope: ["127.0.0.1", "localhost", "::1"].includes(host) ? "loopback" : "external",
    };
  } catch {
    return { protocol: "unknown", scope: "invalid" };
  }
}

function replaceLiteral(value: string, literal: string | null, replacement: string) {
  if (!literal) return value;
  return value.split(literal).join(replacement);
}

export function sanitizeRuntimeDiagnosticText(
  value: string | null,
  state: Pick<RuntimeDiagnosticState, "runtimePath" | "manifestPath" | "wsUrl">,
) {
  if (!value) return value;
  return replaceLiteral(
    replaceLiteral(
      replaceLiteral(value, state.runtimePath, "<runtime-path>"),
      state.manifestPath,
      "<manifest-path>",
    ),
    state.wsUrl,
    "<runtime-endpoint>",
  );
}

export function diagnosticRuntimeSupervisorSummary(
  state: RuntimeDiagnosticState,
): DiagnosticRuntimeSupervisorSummary {
  return {
    phase: state.phase,
    endpoint: endpointSummary(state.wsUrl),
    pid: state.pid,
    runtimeConfigured: Boolean(state.runtimePath),
    manifestConfigured: Boolean(state.manifestPath),
    restartCountInWindow: state.restartCountInWindow,
    lastError: sanitizeRuntimeDiagnosticText(state.lastError, state),
    lastExit: state.lastExit ? { ...state.lastExit } : null,
    integrity: state.integrity ? {
      ...state.integrity,
      issues: state.integrity.issues.map((issue) => sanitizeRuntimeDiagnosticText(issue, state) ?? ""),
    } : null,
  };
}
