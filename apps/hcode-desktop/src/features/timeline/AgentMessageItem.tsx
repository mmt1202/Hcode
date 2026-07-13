import { CheckCircle2, UserRound } from "lucide-react";
import type { TranscriptItem } from "../threads/threadTypes";

type MessageItem = Extract<TranscriptItem, { type: "userMessage" | "agentMessage" }>;

export function AgentMessageItem({ item }: { item: MessageItem }) {
  const isUser = item.type === "userMessage";
  return (
    <article className={`message timeline-message ${isUser ? "userMessage" : "agentMessage"}`} data-item-key={item.key}>
      <header>
        {isUser ? <UserRound size={14} /> : <CheckCircle2 size={14} />}
        <span>{isUser ? "你" : "HCode"}</span>
        {isUser && item.pending ? <small>发送中</small> : null}
      </header>
      <p>{item.text}</p>
      {!isUser && item.source === "notification" ? <span className="streaming-caret" aria-hidden="true" /> : null}
    </article>
  );
}
