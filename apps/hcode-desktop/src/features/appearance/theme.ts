export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = Exclude<ThemePreference, "system">;

export const THEME_STYLES = ["graphite", "aurora", "slate", "carbon", "amber"] as const;
export type ThemeStyle = (typeof THEME_STYLES)[number];

const LEGACY_THEME_STYLE_MAP: Record<string, ThemeStyle> = {
  default: "graphite",
  midnight: "carbon",
  contrast: "slate",
  warm: "amber",
};

export function normalizeThemePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function normalizeThemeStyle(value: unknown): ThemeStyle {
  if (typeof value === "string" && (THEME_STYLES as readonly string[]).includes(value)) return value as ThemeStyle;
  return typeof value === "string" ? LEGACY_THEME_STYLE_MAP[value] ?? "graphite" : "graphite";
}

export function resolveTheme(theme: ThemePreference): ResolvedTheme {
  if (theme === "light" || theme === "dark") return theme;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches) return "light";
  return "dark";
}

export function applyTheme(theme: ThemePreference, style: ThemeStyle): ResolvedTheme {
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.dataset.hcodeTheme = theme;
  root.dataset.hcodeResolvedTheme = resolved;
  root.dataset.hcodeThemeStyle = normalizeThemeStyle(style);
  root.style.colorScheme = resolved;
  return resolved;
}

export function onSystemThemeChanged(callback: (theme: ResolvedTheme) => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
  const query = window.matchMedia("(prefers-color-scheme: light)");
  const listener = () => callback(query.matches ? "light" : "dark");
  query.addEventListener?.("change", listener);
  return () => query.removeEventListener?.("change", listener);
}
