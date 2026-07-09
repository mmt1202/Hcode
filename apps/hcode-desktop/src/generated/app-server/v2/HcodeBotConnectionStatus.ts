import type { HcodeBotReadiness } from "./HcodeBotReadiness";

export type HcodeBotConnectionStatus = { platform: string, label: string, enabled: boolean, configured: boolean, credentialConfigured: boolean, endpoint: string | null, accountId: string | null, readiness: HcodeBotReadiness, };
