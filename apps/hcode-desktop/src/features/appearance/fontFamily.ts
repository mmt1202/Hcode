export const DEFAULT_UI_FONT = "Aptos, Segoe UI Variable, Microsoft YaHei UI, sans-serif";
export const DEFAULT_MONO_FONT = "Cascadia Code, SFMono-Regular, Consolas, monospace";

export function normalizeFontFamily(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const normalized = value.replace(/[\r\n]/g, " ").trim().slice(0, 256);
  return normalized || fallback;
}

export function applyFontFamilies(fontFamily: string, monoFontFamily: string): void {
  const root = document.documentElement;
  root.style.setProperty("--hcode-ui-font", normalizeFontFamily(fontFamily, DEFAULT_UI_FONT));
  root.style.setProperty("--hcode-mono-font", normalizeFontFamily(monoFontFamily, DEFAULT_MONO_FONT));
  root.style.setProperty("--font-sans", normalizeFontFamily(fontFamily, DEFAULT_UI_FONT));
  root.style.setProperty("--font-mono", normalizeFontFamily(monoFontFamily, DEFAULT_MONO_FONT));
}
