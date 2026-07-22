export const MIN_TEXT_SIZE = 11;
export const MAX_TEXT_SIZE = 22;
export const DEFAULT_TEXT_SIZE = 14;

export function normalizeTextSize(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_TEXT_SIZE;
  return Math.min(MAX_TEXT_SIZE, Math.max(MIN_TEXT_SIZE, Math.round(parsed)));
}

export function applyTextSize(value: unknown): number {
  const size = normalizeTextSize(value);
  document.documentElement.style.setProperty("--hcode-base-font-size", `${size}px`);
  document.body.style.fontSize = `${size}px`;
  return size;
}
