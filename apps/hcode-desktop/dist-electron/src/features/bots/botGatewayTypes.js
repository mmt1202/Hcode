export function botGatewaySessionKey(platform, conversationId) {
    return `${platform}:${conversationId}`;
}
