import type { HcodeBotConnectionStatus } from "./HcodeBotConnectionStatus";
import type { HcodeBotValidationIssue } from "./HcodeBotValidationIssue";

export type HcodeBotStatusReadResponse = { exists: boolean, enabled: boolean, valid: boolean, controlServiceUrl: string | null, defaultWorkspace: string | null, connectionCount: number, readyCount: number, connections: Array<HcodeBotConnectionStatus>, issues: Array<HcodeBotValidationIssue>, };
