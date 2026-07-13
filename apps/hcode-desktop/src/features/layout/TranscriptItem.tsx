import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import { AgentMessageItem } from "../timeline/AgentMessageItem";
import { ApprovalItem } from "../timeline/ApprovalItem";
import { CommandItem } from "../timeline/CommandItem";
import { FileChangeItem } from "../timeline/FileChangeItem";
import { PlanItem } from "../timeline/PlanItem";
import { ReasoningItem } from "../timeline/ReasoningItem";
import { ToolCallItem } from "../timeline/ToolCallItem";

function assertNever(value: never): never {
  throw new Error(`Unsupported timeline item: ${JSON.stringify(value)}`);
}

export function TranscriptItem({ item, onApprovalDecision }: {
  item: TranscriptItemType;
  onApprovalDecision?: (id: string, decision: "accept" | "decline") => void;
}) {
  switch (item.type) {
    case "userMessage":
    case "agentMessage":
      return <AgentMessageItem item={item} />;
    case "commandExecution":
      return <CommandItem item={item} />;
    case "toolCall":
    case "event":
      return <ToolCallItem item={item} />;
    case "reasoning":
      return <ReasoningItem item={item} />;
    case "plan":
      return <PlanItem item={item} />;
    case "approvalRequest":
      return <ApprovalItem item={item} onDecision={onApprovalDecision} />;
    case "diff":
      return <FileChangeItem item={item} />;
    default:
      return assertNever(item);
  }
}
