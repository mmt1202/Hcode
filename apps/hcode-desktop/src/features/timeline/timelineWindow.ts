export interface TimelineWindowInput {
  estimatedRowHeight?: number;
  itemKeys: string[];
  maxMounted?: number;
  overscan?: number;
  requestedStart?: number;
  visibleCount?: number;
}

export interface TimelineWindow {
  anchorKey: string | null;
  bottomSpacerPx: number;
  end: number;
  start: number;
  topSpacerPx: number;
}

export function calculateTimelineWindow({
  estimatedRowHeight = 96,
  itemKeys,
  maxMounted = 160,
  overscan = 20,
  requestedStart,
  visibleCount = 60,
}: TimelineWindowInput): TimelineWindow {
  const count = itemKeys.length;
  let start = 0;
  let end = count;

  if (count > maxMounted) {
    if (requestedStart === undefined) {
      start = count - maxMounted;
    } else {
      start = Math.max(0, Math.min(requestedStart - overscan, count - 1));
      end = Math.min(count, requestedStart + visibleCount + overscan);
      if (end - start > maxMounted) {
        end = start + maxMounted;
      }
    }
  }

  return {
    anchorKey: itemKeys[start] ?? null,
    bottomSpacerPx: (count - end) * estimatedRowHeight,
    end,
    start,
    topSpacerPx: start * estimatedRowHeight,
  };
}
