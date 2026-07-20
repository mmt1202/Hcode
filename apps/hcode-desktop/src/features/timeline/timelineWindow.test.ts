import { describe, expect, it } from "vitest";

import { calculateTimelineWindow } from "./timelineWindow";

const keys = (count: number) => Array.from({ length: count }, (_, index) => `item-${index}`);

describe("calculateTimelineWindow", () => {
  it("renders short timelines without spacers", () => {
    expect(calculateTimelineWindow({ itemKeys: keys(40) })).toEqual({
      anchorKey: "item-0",
      bottomSpacerPx: 0,
      end: 40,
      start: 0,
      topSpacerPx: 0,
    });
  });

  it("bounds a long followed timeline to its latest 160 items", () => {
    expect(calculateTimelineWindow({ estimatedRowHeight: 80, itemKeys: keys(500) })).toEqual({
      anchorKey: "item-340",
      bottomSpacerPx: 0,
      end: 500,
      start: 340,
      topSpacerPx: 27_200,
    });
  });

  it("keeps overscan around a user-selected viewport", () => {
    expect(calculateTimelineWindow({
      estimatedRowHeight: 80,
      itemKeys: keys(500),
      requestedStart: 120,
      visibleCount: 40,
    })).toEqual({
      anchorKey: "item-100",
      bottomSpacerPx: 25_600,
      end: 180,
      start: 100,
      topSpacerPx: 8_000,
    });
  });
});
