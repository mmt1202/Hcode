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
      id: String(approval.id),
      status: "pending",
      title: approval.title,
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
