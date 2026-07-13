import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { TranscriptItem } from "../threads/threadTypes";

export function collectActiveThreadItems(runtime: AppServerRuntimeController): TranscriptItem[] {
  const thread = runtime.selectedThread;
  if (!thread) {
    return [];
  }

  const approvalItems: TranscriptItem[] = runtime.pendingApprovals
    .filter((approval) => approval.threadId === thread.threadId)
    .map((approval) => ({
      createdAt: Date.now(),
      description: approval.description,
      error: approval.error,
      id: String(approval.id),
      key: `${approval.threadId}:approval:${String(approval.id)}`,
      protocolItemId: approval.itemId || null,
      source: "notification",
      status: approval.status === "resolved" ? "approved" : approval.status,
      threadId: approval.threadId,
      title: approval.title,
      turnId: approval.turnId || null,
      type: "approvalRequest",
    }));

  return [...thread.items, ...approvalItems];
}

export function formatCount(value: number | bigint) {
  if (typeof value === "bigint") {
    return value.toLocaleString("zh-CN");
  }

  return new Intl.NumberFormat("zh-CN").format(value);
}
