import type { AskForApproval } from "../../generated/app-server/v2/AskForApproval";
import type { SandboxPolicy } from "../../generated/app-server/v2/SandboxPolicy";
import type { ExecutionModeId } from "./composerOrchestration";

export type ExecutionModeTurnOverrides = {
  approvalPolicy: AskForApproval;
  sandboxPolicy: SandboxPolicy;
};

const RISK_ORDER: Record<ExecutionModeId, number> = {
  readOnly: 0,
  ask: 1,
  auto: 2,
  full: 3,
};

export function executionModeRisk(id: ExecutionModeId): number {
  return RISK_ORDER[id];
}

export function isExecutionModeDowngrade(
  current: ExecutionModeId,
  next: ExecutionModeId,
): boolean {
  return executionModeRisk(next) < executionModeRisk(current);
}

export function executionModeTurnOverrides(
  id: ExecutionModeId,
  workspaceRoot: string,
): ExecutionModeTurnOverrides {
  const root = workspaceRoot.trim();

  if (id === "readOnly") {
    return {
      approvalPolicy: "untrusted",
      sandboxPolicy: {
        type: "readOnly",
        networkAccess: false,
      },
    };
  }

  if (id === "full") {
    return {
      approvalPolicy: "never",
      sandboxPolicy: {
        type: "dangerFullAccess",
      },
    };
  }

  return {
    approvalPolicy: id === "auto" ? "never" : "on-request",
    sandboxPolicy: {
      type: "workspaceWrite",
      writableRoots: root ? [root] : [],
      networkAccess: false,
      excludeTmpdirEnvVar: false,
      excludeSlashTmp: false,
    },
  };
}
