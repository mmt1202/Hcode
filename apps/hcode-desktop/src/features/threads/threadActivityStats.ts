import type { ApprovalRequestState, ThreadState, TranscriptItem } from "./threadTypes";

function countItems(items: TranscriptItem[], type: TranscriptItem["type"]) {
  return items.filter((item) => item.type === type).length;
}

export function selectThreadActivityStats(
  thread: ThreadState | null,
  pendingApprovals: ApprovalRequestState[],
) {
  const items = thread?.items ?? [];
  const approvalCount = pendingApprovals.filter((approval) => approval.threadId === thread?.threadId).length;
  const commandCount = countItems(items, "commandExecution");
  const toolCallCount = countItems(items, "toolCall");
  const diffCount = countItems(items, "diff");
  const planCount = countItems(items, "plan");
  const reasoningCount = countItems(items, "reasoning");
  const eventCount = countItems(items, "event");

  return {
    approvalCount,
    commandCount,
    diffCount,
    eventCount,
    planCount,
    reasoningCount,
    toolActivityCount: commandCount + toolCallCount,
    toolCallCount,
    traceCount: planCount + reasoningCount + eventCount,
  };
}
