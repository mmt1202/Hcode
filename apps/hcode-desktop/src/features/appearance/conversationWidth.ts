export const CONVERSATION_WIDTHS = ["compact", "comfortable", "wide"] as const;
export type ConversationWidth = (typeof CONVERSATION_WIDTHS)[number];

const WIDTH_VALUES: Record<ConversationWidth, string> = {
  compact: "760px",
  comfortable: "960px",
  wide: "1180px",
};

export function normalizeConversationWidth(value: unknown): ConversationWidth {
  return typeof value === "string" && (CONVERSATION_WIDTHS as readonly string[]).includes(value)
    ? value as ConversationWidth
    : "comfortable";
}

export function applyConversationWidth(value: unknown): ConversationWidth {
  const width = normalizeConversationWidth(value);
  document.documentElement.dataset.hcodeConversationWidth = width;
  document.documentElement.style.setProperty("--hcode-conversation-width", WIDTH_VALUES[width]);
  return width;
}
