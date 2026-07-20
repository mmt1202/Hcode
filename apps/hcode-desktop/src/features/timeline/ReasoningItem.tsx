import type { TranscriptItem } from "../threads/threadTypes";
import { RichMessageDocument } from "./RichMessageDocument";

type ReasoningTimelineItem = Extract<TranscriptItem, { type: "reasoning" }>;

export function ReasoningItem({ item }: { item: ReasoningTimelineItem }) {
  return (
    <div className="hcode-reasoning-stream" data-item-key={item.key}>
      <RichMessageDocument text={item.text} />
      {item.source === "notification" ? <span aria-label="正在推理" className="streaming-caret" /> : null}
    </div>
  );
}
