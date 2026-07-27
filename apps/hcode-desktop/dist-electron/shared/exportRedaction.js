export const EXPORT_REDACTED_VALUE = "[REDACTED]";
const sensitiveKeySuffixes = [
    "apikey",
    "accesstoken",
    "refreshtoken",
    "idtoken",
    "authtoken",
    "bearertoken",
    "oauthtoken",
    "sessiontoken",
    "clientsecret",
    "appsecret",
    "webhooksecret",
    "signingsecret",
    "secretvalue",
    "privatekey",
    "password",
    "passwd",
];
const sensitiveExactKeys = new Set([
    "authorization",
    "cookie",
    "cookies",
    "credential",
    "credentials",
    "secret",
    "token",
]);
function normalizedKey(key) {
    return key.replace(/[^a-z0-9]/gi, "").toLocaleLowerCase();
}
export function isSensitiveExportKey(key) {
    const normalized = normalizedKey(key);
    if (sensitiveExactKeys.has(normalized))
        return true;
    return sensitiveKeySuffixes.some((suffix) => normalized.endsWith(suffix));
}
export function redactSensitiveExportText(value) {
    const assignmentKeys = "api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|auth[_-]?token|bearer[_-]?token|oauth[_-]?token|session[_-]?token|client[_-]?secret|app[_-]?secret|webhook[_-]?secret|signing[_-]?secret|secret(?:[_-]?value)?|private[_-]?key|password|passwd|authorization|cookie|credentials?";
    const jsonKeys = "api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|auth[_-]?token|bearer[_-]?token|oauth[_-]?token|session[_-]?token|client[_-]?secret|app[_-]?secret|webhook[_-]?secret|signing[_-]?secret|secret[_-]?value|private[_-]?key|password|passwd|authorization|cookie|credentials?";
    return value
        .replace(new RegExp(`^(\\s*(?:${assignmentKeys})\\s*=\\s*).+$`, "gim"), `$1\"${EXPORT_REDACTED_VALUE}\"`)
        .replace(new RegExp(`(\"(?:${jsonKeys})\"\\s*:\\s*)\"(?:\\\\.|[^\"])*\"`, "gi"), `$1\"${EXPORT_REDACTED_VALUE}\"`)
        .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, `Bearer ${EXPORT_REDACTED_VALUE}`)
        .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, EXPORT_REDACTED_VALUE)
        .replace(/([?&](?:api[_-]?key|access[_-]?token|refresh[_-]?token|oauth[_-]?token|session[_-]?token|token|secret|password)=)[^&#\s]+/gi, `$1${EXPORT_REDACTED_VALUE}`)
        .replace(/(https?:\/\/)[^\s/@:]+:[^\s/@]+@/gi, `$1${EXPORT_REDACTED_VALUE}@`);
}
export function redactExportPayload(value) {
    return redactValue(value, new WeakSet());
}
function redactValue(value, seen) {
    if (typeof value === "string")
        return redactSensitiveExportText(value);
    if (typeof value === "bigint")
        return value.toString();
    if (value === null || typeof value !== "object")
        return value;
    if (value instanceof Date)
        return value.toISOString();
    if (value instanceof URL)
        return redactSensitiveExportText(value.toString());
    if (value instanceof Error) {
        return {
            name: value.name,
            message: redactSensitiveExportText(value.message),
            stack: value.stack ? redactSensitiveExportText(value.stack) : null,
        };
    }
    if (seen.has(value))
        return "[Circular]";
    seen.add(value);
    if (Array.isArray(value))
        return value.map((item) => redactValue(item, seen));
    const result = {};
    for (const [key, child] of Object.entries(value)) {
        result[key] = isSensitiveExportKey(key) ? EXPORT_REDACTED_VALUE : redactValue(child, seen);
    }
    return result;
}
