export type ZoomLevel = number;

export const MIN_ZOOM = 0.75;
export const MAX_ZOOM = 1.5;
export const ZOOM_STEP = 0.05;

export function snapZoom(value: unknown): ZoomLevel {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 1;
  const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, parsed));
  return Math.round(clamped / ZOOM_STEP) * ZOOM_STEP;
}

export function zoomToPercent(value: unknown): number {
  return Math.round(snapZoom(value) * 100);
}

export function applyZoom(value: unknown): ZoomLevel {
  const zoom = snapZoom(value);
  const bodyStyle = document.body.style as CSSStyleDeclaration & { zoom?: string };
  bodyStyle.zoom = String(zoom);
  return zoom;
}
