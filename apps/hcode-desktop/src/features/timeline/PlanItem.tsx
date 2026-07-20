import type { TranscriptItem } from "../threads/threadTypes";

type PlanTimelineItem = Extract<TranscriptItem, { type: "plan" }>;

export function PlanItem({ item }: { item: PlanTimelineItem }) {
  return <p className="timeline-prose-detail timeline-plan-detail" data-item-key={item.key}>{item.text}</p>;
}
