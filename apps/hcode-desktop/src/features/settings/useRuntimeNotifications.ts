import { useEffect, useRef } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { ApprovalRequestState } from "../threads/threadTypes";
import { sendHCodeNotification } from "./notificationPreferences";

function threadLabel(name: string | null | undefined, preview: string | null | undefined) {
  return name?.trim() || preview?.trim().slice(0, 80) || "HCode 任务";
}

export function approvalNotificationEvent(request: ApprovalRequestState) {
  return request.kind === "toolUserInput"
    || request.kind === "mcpElicitation"
    || request.kind === "dynamicToolInput"
    ? "inputRequired" as const
    : "approvalRequired" as const;
}

export function useRuntimeNotifications(runtime: AppServerRuntimeController) {
  const selectedTurnStatus = runtime.selectedThread?.lastTurnStatus ?? null;
  const selectedThreadId = runtime.selectedThreadId;
  const selectedThreadTitle = runtime.selectedThread?.title || "当前任务";
  const previousSelectedRef = useRef<{ threadId: string | null; status: typeof selectedTurnStatus }>({
    threadId: selectedThreadId,
    status: selectedTurnStatus,
  });

  useEffect(() => {
    const previous = previousSelectedRef.current;
    previousSelectedRef.current = { threadId: selectedThreadId, status: selectedTurnStatus };
    if (previous.threadId !== selectedThreadId) return;
    if (previous.status !== "inProgress" || selectedTurnStatus === previous.status) return;
    if (selectedTurnStatus === "completed") {
      void sendHCodeNotification("taskCompleted", {
        title: "任务已完成",
        body: selectedThreadTitle,
      });
    } else if (selectedTurnStatus === "failed") {
      void sendHCodeNotification("taskFailed", {
        title: "任务执行失败",
        body: runtime.selectedThread?.lastTurnError?.message || selectedThreadTitle,
      });
    }
  }, [runtime.selectedThread?.lastTurnError?.message, selectedThreadId, selectedThreadTitle, selectedTurnStatus]);

  const threadStatuses = runtime.threadList?.data ?? [];
  const threadStatusSignature = threadStatuses.map((thread) => `${thread.id}:${thread.status.type}:${thread.updatedAt}`).join("|");
  const previousThreadStatusesRef = useRef(new Map<string, string>());
  const threadsInitializedRef = useRef(false);

  useEffect(() => {
    const next = new Map(threadStatuses.map((thread) => [thread.id, thread.status.type]));
    if (!threadsInitializedRef.current) {
      threadsInitializedRef.current = true;
      previousThreadStatusesRef.current = next;
      return;
    }
    for (const thread of threadStatuses) {
      if (thread.id === selectedThreadId) continue;
      const previous = previousThreadStatusesRef.current.get(thread.id);
      if (previous !== "active" || thread.status.type === "active") continue;
      const label = threadLabel(thread.name, thread.preview);
      if (thread.status.type === "systemError") {
        void sendHCodeNotification("longTaskUpdated", {
          title: "后台任务异常",
          body: label,
        });
      } else if (thread.status.type === "idle") {
        void sendHCodeNotification("longTaskUpdated", {
          title: "后台任务已结束",
          body: label,
        });
      }
    }
    previousThreadStatusesRef.current = next;
  }, [selectedThreadId, threadStatusSignature]);

  const pendingApprovals = runtime.pendingApprovals.filter((request) => request.status === "pending");
  const pendingSignature = pendingApprovals.map((request) => `${request.id}:${request.status}`).join("|");
  const knownApprovalIdsRef = useRef(new Set<string>());
  const approvalsInitializedRef = useRef(false);

  useEffect(() => {
    const nextIds = new Set(pendingApprovals.map((request) => String(request.id)));
    if (!approvalsInitializedRef.current) {
      approvalsInitializedRef.current = true;
      knownApprovalIdsRef.current = nextIds;
      return;
    }
    for (const request of pendingApprovals) {
      const id = String(request.id);
      if (knownApprovalIdsRef.current.has(id)) continue;
      const event = approvalNotificationEvent(request);
      void sendHCodeNotification(event, {
        title: event === "inputRequired" ? "任务等待你的输入" : "任务等待审批",
        body: request.title || request.description || "打开 HCode 处理当前请求。",
      });
    }
    knownApprovalIdsRef.current = nextIds;
  }, [pendingSignature]);

  const goal = runtime.selectedThreadGoal;
  const goalSignature = goal ? `${goal.threadId}:${goal.status}:${goal.updatedAt}` : "";
  const previousGoalRef = useRef<{ threadId: string | null; signature: string }>({
    threadId: goal?.threadId ?? null,
    signature: goalSignature,
  });

  useEffect(() => {
    const previous = previousGoalRef.current;
    previousGoalRef.current = { threadId: goal?.threadId ?? null, signature: goalSignature };
    if (!goal || previous.threadId !== goal.threadId || previous.signature === goalSignature) return;
    const statusLabels = {
      active: "目标正在执行",
      paused: "目标已暂停",
      blocked: "目标被阻塞",
      usageLimited: "目标达到用量限制",
      budgetLimited: "目标达到预算限制",
      complete: "目标已完成",
    } as const;
    void sendHCodeNotification("goalUpdated", {
      title: statusLabels[goal.status],
      body: goal.objective,
    });
  }, [goalSignature]);

  const runtimeErrors = runtime.errors ?? {};
  const errorSignature = Object.entries(runtimeErrors).sort(([left], [right]) => left.localeCompare(right)).map(([key, value]) => `${key}:${value}`).join("|");
  const previousErrorsRef = useRef(new Map<string, string>());
  const errorsInitializedRef = useRef(false);

  useEffect(() => {
    const next = new Map(Object.entries(runtimeErrors));
    if (!errorsInitializedRef.current) {
      errorsInitializedRef.current = true;
      previousErrorsRef.current = next;
      return;
    }
    for (const [scope, message] of next) {
      if (!message || previousErrorsRef.current.get(scope) === message) continue;
      void sendHCodeNotification("integrationIssue", {
        title: `${scope} 出现异常`,
        body: message,
      });
    }
    previousErrorsRef.current = next;
  }, [errorSignature]);
}
