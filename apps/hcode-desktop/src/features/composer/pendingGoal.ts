import type { ThreadGoalSetParams } from "../../generated/app-server/v2/ThreadGoalSetParams";

export type PendingGoal = Omit<ThreadGoalSetParams, "threadId">;

const PENDING_GOAL_KEY = "hcode:composer:pending-goal";

export function readPendingGoal(): PendingGoal | null {
  if (typeof window === "undefined") return null;
  try {
    const value = JSON.parse(window.localStorage.getItem(PENDING_GOAL_KEY) ?? "null") as unknown;
    if (!value || typeof value !== "object") return null;
    const pending = value as Record<string, unknown>;
    if (typeof pending.objective !== "string" || !pending.objective.trim()) return null;
    return {
      objective: pending.objective.trim(),
      status: pending.status === "active"
        || pending.status === "paused"
        || pending.status === "blocked"
        || pending.status === "usageLimited"
        || pending.status === "budgetLimited"
        || pending.status === "complete"
        ? pending.status
        : "active",
      tokenBudget: typeof pending.tokenBudget === "number" && Number.isFinite(pending.tokenBudget)
        ? pending.tokenBudget
        : null,
    };
  } catch {
    return null;
  }
}

export function stagePendingGoal(goal: PendingGoal): PendingGoal {
  const normalized: PendingGoal = {
    objective: goal.objective?.trim() || null,
    status: goal.status ?? "active",
    tokenBudget: goal.tokenBudget ?? null,
  };
  if (!normalized.objective) throw new Error("目标内容不能为空");
  if (typeof window !== "undefined") {
    window.localStorage.setItem(PENDING_GOAL_KEY, JSON.stringify(normalized));
  }
  return normalized;
}

export function clearPendingGoal() {
  if (typeof window !== "undefined") window.localStorage.removeItem(PENDING_GOAL_KEY);
}
