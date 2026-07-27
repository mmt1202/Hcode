function endpointSummary(value) {
    if (!value)
        return null;
    try {
        const url = new URL(value);
        const host = url.hostname.replace(/^\[|\]$/g, "").toLocaleLowerCase();
        return {
            protocol: url.protocol.replace(/:$/, ""),
            scope: ["127.0.0.1", "localhost", "::1"].includes(host) ? "loopback" : "external",
        };
    }
    catch {
        return { protocol: "unknown", scope: "invalid" };
    }
}
function replaceLiteral(value, literal, replacement) {
    if (!literal)
        return value;
    return value.split(literal).join(replacement);
}
export function sanitizeRuntimeDiagnosticText(value, state) {
    if (!value)
        return value;
    return replaceLiteral(replaceLiteral(replaceLiteral(value, state.runtimePath, "<runtime-path>"), state.manifestPath, "<manifest-path>"), state.wsUrl, "<runtime-endpoint>");
}
export function diagnosticRuntimeSupervisorSummary(state) {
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
