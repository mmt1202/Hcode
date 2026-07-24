import { describe, expect, it } from "vitest";
import type { ApprovalRequestState } from "../threads/threadTypes";
import { approvalNotificationEvent } from "./useRuntimeNotifications";

describe("runtime notification routing", () => {
  it.each(["toolUserInput", "mcpElicitation", "dynamicToolInput"] as const)(
    "routes %s to input-required notifications",
    (kind) => {
      expect(approvalNotificationEvent({ kind } as ApprovalRequestState)).toBe("inputRequired");
    },
  );

  it.each(["commandExecution", "fileChange", "permissions", "mcpServer", "tool"] as const)(
    "routes %s to approval-required notifications",
    (kind) => {
      expect(approvalNotificationEvent({ kind } as ApprovalRequestState)).toBe("approvalRequired");
    },
  );
});
