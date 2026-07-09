import type { HcodeBotStatusReadResponse } from "./HcodeBotStatusReadResponse";

export type HcodeBotControlResponse = { accepted: boolean, message: string, status: HcodeBotStatusReadResponse, };
