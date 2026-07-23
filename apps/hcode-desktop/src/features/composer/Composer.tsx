import { useEffect, useMemo, useRef } from "react";

import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { ThreadGoalSetResponse } from "../../generated/app-server/v2/ThreadGoalSetResponse";
import type { HcodeLifecycleRequest } from "../hcode/lifecycleTypes";
import { ComposerOrchestrator } from "./ComposerOrchestrator";
import { GoalDock } from "./GoalDock";
import {
  readTaskMode,
  taskModeStorageKey,
  writeTaskMode,
} from "./composerOrchestration";
import {
  clearPendingGoal,
  readPendingGoal,
  stagePendingGoal,
} from "./pendingGoal";

export function Composer({ disabled, modelLabel, onRunLifecycle, onSend, runtime }: {
  disabled?: boolean;
  modelLabel: string;
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<string>;
  onSend: (text: string) => Promise<void>;
  runtime: AppServerRuntimeController;
}) {
  const applyingPendingGoalRef = useRef<string | null>(null);

  useEffect(() => {
    const threadId = runtime.selectedThreadId;
    if (!threadId) return;

    if (localStorage.getItem(taskModeStorageKey(threadId)) === null) {
      writeTaskMode(threadId, readTaskMode(null));
    }

    const pendingGoal = readPendingGoal();
    if (!pendingGoal || applyingPendingGoalRef.current === threadId) return;
    applyingPendingGoalRef.current = threadId;
    void runtime.setSelectedThreadGoal(pendingGoal)
      .then(() => clearPendingGoal())
      .catch((error) => {
        console.error("[hcode-composer] failed to attach pending goal", error);
      })
      .finally(() => {
        applyingPendingGoalRef.current = null;
      });
  }, [runtime.selectedThreadId, runtime.setSelectedThreadGoal]);

  const composerRuntime = useMemo<AppServerRuntimeController>(() => ({
    ...runtime,
    async setSelectedThreadGoal(params): Promise<ThreadGoalSetResponse> {
      if (runtime.selectedThreadId) return runtime.setSelectedThreadGoal(params);
      const staged = stagePendingGoal(params);
      const now = Date.now();
      return {
        goal: {
          threadId: "pending",
          objective: staged.objective ?? "",
          status: staged.status ?? "active",
          tokenBudget: staged.tokenBudget ?? null,
          tokensUsed: 0,
          timeUsedSeconds: 0,
          createdAt: now,
          updatedAt: now,
        },
      };
    },
  }), [runtime]);

  return <>
    <GoalDock runtime={runtime} />
    <ComposerOrchestrator
      disabled={disabled}
      modelLabel={modelLabel}
      onRunLifecycle={onRunLifecycle}
      onSend={onSend}
      runtime={composerRuntime}
    />
  </>;
}
