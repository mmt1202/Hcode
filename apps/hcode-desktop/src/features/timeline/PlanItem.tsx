import { Route } from "lucide-react";
import type { TranscriptItem } from "../threads/threadTypes";

type PlanTimelineItem = Extract<TranscriptItem, { type: "plan" }>;

export function PlanItem({ item }: { item: PlanTimelineItem }) {
  return (
    <article className="message plan-card timeline-plan" data-item-key={item.key}>
      <header><Route size={15} /><span>执行计划</span></header>
      <p>{item.text}</p>
    </article>
  );
}
