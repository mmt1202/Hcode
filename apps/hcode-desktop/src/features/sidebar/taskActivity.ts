export type TaskActivityKind = "running" | "approval" | "error" | "idle";

export interface TaskActivityInput {
  activeTurnId: string | null;
  hasPendingApproval: boolean;
  status: "active" | "idle" | "error";
}

export interface TaskActivity {
  kind: TaskActivityKind;
  label: string;
}

export function deriveTaskActivity(input: TaskActivityInput): TaskActivity {
  if (input.hasPendingApproval) return { kind: "approval", label: "等待审批" };
  if (input.activeTurnId || input.status === "active") return { kind: "running", label: "任务运行中" };
  if (input.status === "error") return { kind: "error", label: "任务失败" };
  return { kind: "idle", label: "任务空闲" };
}
