export type BotGatewayPlatform = "qq" | "weChat" | "feishu";

export interface BotGatewayMessage {
  conversationId: string;
  groupId?: string | null;
  id: string;
  platform: BotGatewayPlatform;
  receivedAt?: number | null;
  senderId: string;
  text: string;
  title?: string | null;
  workspace?: string | null;
}

export interface BotGatewayPullRequest {
  baseUrl: string;
  cursor?: string | null;
  limit?: number;
}

export interface BotGatewayPullResponse {
  cursor: string | null;
  messages: BotGatewayMessage[];
}

export interface BotGatewayHealthResponse {
  connected: boolean;
  gatewayVersion: string | null;
  platforms: BotGatewayPlatform[];
}

export interface BotGatewayReplyRequest {
  baseUrl: string;
  error?: string | null;
  messageId: string;
  platform: BotGatewayPlatform;
  status: "completed" | "failed" | "interrupted";
  text?: string | null;
  threadId: string;
  turnId: string;
}

export interface BotGatewaySession {
  activeMessageId?: string | null;
  activeTurnId?: string | null;
  conversationId: string;
  lastMessageId: string | null;
  platform: BotGatewayPlatform;
  threadId: string;
  updatedAt: number;
}

export function botGatewaySessionKey(platform: BotGatewayPlatform, conversationId: string) {
  return `${platform}:${conversationId}`;
}
