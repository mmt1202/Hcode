import { Brain } from "lucide-react";
import type { TranscriptItem } from "../threads/threadTypes";

type ReasoningTimelineItem = Extract<TranscriptItem, { type: "reasoning" }>;

export function ReasoningItem({ item }: { item: ReasoningTimelineItem }) {
  return (
    <details className="message reasoning-card timeline-collapsible" data-item-key={item.key}>
      <summary><Brain size={15} /><span>推理过程</span></summary>
      <p>{item.text}</p>
    </details>
  );
}
