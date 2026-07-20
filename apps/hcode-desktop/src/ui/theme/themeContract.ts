export const requiredThemeTokens = [
  "surface-canvas",
  "surface-sidebar",
  "surface-raised",
  "surface-overlay",
  "surface-hover",
  "surface-selected",
  "text-primary",
  "text-secondary",
  "text-muted",
  "border-subtle",
  "border-strong",
  "focus-ring",
  "accent",
  "accent-contrast",
  "danger",
  "success",
  "warning",
] as const;

export type ThemeToken = (typeof requiredThemeTokens)[number];

export function themeVar(token: ThemeToken) {
  return `var(--${token})`;
}
