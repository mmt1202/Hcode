export const STATUS_BAR_ITEM_IDS = ["runtime", "provider", "workspace", "usage", "git", "approvals"] as const;
export type StatusBarItemId = (typeof STATUS_BAR_ITEM_IDS)[number];

export const DEFAULT_STATUS_BAR_ITEMS: StatusBarItemId[] = ["runtime", "provider", "workspace", "usage"];

export function normalizeStatusBarItems(value: unknown): StatusBarItemId[] {
  if (!Array.isArray(value)) return [...DEFAULT_STATUS_BAR_ITEMS];
  const unique = new Set<StatusBarItemId>();
  for (const item of value) {
    if (typeof item === "string" && (STATUS_BAR_ITEM_IDS as readonly string[]).includes(item)) unique.add(item as StatusBarItemId);
  }
  return unique.size ? [...unique] : [...DEFAULT_STATUS_BAR_ITEMS];
}
