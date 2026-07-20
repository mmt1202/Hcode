export function reconnectDelayMs(attempt: number): number {
  return Math.min(250 * (2 ** Math.max(0, attempt)), 8_000);
}
