import type { AccountRateLimitsUpdatedNotification } from "../../generated/app-server/v2/AccountRateLimitsUpdatedNotification";
import type { AccountUpdatedNotification } from "../../generated/app-server/v2/AccountUpdatedNotification";
import type { AgentMessageDeltaNotification } from "../../generated/app-server/v2/AgentMessageDeltaNotification";
import type { CommandExecutionOutputDeltaNotification } from "../../generated/app-server/v2/CommandExecutionOutputDeltaNotification";
import type { CommandExecutionRequestApprovalParams } from "../../generated/app-server/v2/CommandExecutionRequestApprovalParams";
import type { ContextCompactedNotification } from "../../generated/app-server/v2/ContextCompactedNotification";
import type { ExternalAgentConfigImportCompletedNotification } from "../../generated/app-server/v2/ExternalAgentConfigImportCompletedNotification";
import type { ExternalAgentConfigImportProgressNotification } from "../../generated/app-server/v2/ExternalAgentConfigImportProgressNotification";
import type { FileChangeRequestApprovalParams } from "../../generated/app-server/v2/FileChangeRequestApprovalParams";
import type { FsChangedNotification } from "../../generated/app-server/v2/FsChangedNotification";
import type { ItemCompletedNotification } from "../../generated/app-server/v2/ItemCompletedNotification";
import type { ItemStartedNotification } from "../../generated/app-server/v2/ItemStartedNotification";
import type { PermissionsRequestApprovalParams } from "../../generated/app-server/v2/PermissionsRequestApprovalParams";
import type { ServerRequestResolvedNotification } from "../../generated/app-server/v2/ServerRequestResolvedNotification";
import type { ThreadGoalClearedNotification } from "../../generated/app-server/v2/ThreadGoalClearedNotification";
import type { ThreadGoalUpdatedNotification } from "../../generated/app-server/v2/ThreadGoalUpdatedNotification";
import type { ThreadNameUpdatedNotification } from "../../generated/app-server/v2/ThreadNameUpdatedNotification";
import type { ThreadSettingsUpdatedNotification } from "../../generated/app-server/v2/ThreadSettingsUpdatedNotification";
import type { ThreadStartedNotification } from "../../generated/app-server/v2/ThreadStartedNotification";
import type { ThreadStatusChangedNotification } from "../../generated/app-server/v2/ThreadStatusChangedNotification";
import type { ThreadTokenUsageUpdatedNotification } from "../../generated/app-server/v2/ThreadTokenUsageUpdatedNotification";
import type { TurnCompletedNotification } from "../../generated/app-server/v2/TurnCompletedNotification";
import type { TurnStartedNotification } from "../../generated/app-server/v2/TurnStartedNotification";
import type { WindowsSandboxSetupCompletedNotification } from "../../generated/app-server/v2/WindowsSandboxSetupCompletedNotification";
import {
  appendAgentDelta,
  appendCommandDelta,
  appendOrReplaceItem,
  applyThreadNameNotification,
  applyThreadSettingsNotification,
  applyThreadStatusNotification,
  applyTokenUsageNotification,
  applyTurnCompletedNotification,
  applyTurnStartedNotification,
  mapThreadToThreadState,
} from "../runtimeMapping";
import type { RuntimeContext } from "./runtimeContext";
import { addOrReplaceThreadListItem } from "./threadRuntime";

export interface RuntimeNotification {
  id?: string | number;
  method?: string;
  params?: unknown;
}

export interface NotificationRuntime {
  handle(message: unknown): void;
}

export function createNotificationRuntime(context: RuntimeContext): NotificationRuntime {
  const client = context.client;
  if (!client) {
    throw new Error("app-server 未连接，无法创建通知路由");
  }
  const setState = context.updateState;

  const handle = (message: unknown) => {
    
    if (!message || typeof message !== "object") {
      return;
    }
    const payload = message as { method?: string; params?: unknown };
    if (payload.method === "item/started" && payload.params) {
      const notification = payload.params as ItemStartedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendOrReplaceItem(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "item/completed" && payload.params) {
      const notification = payload.params as ItemCompletedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendOrReplaceItem(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "item/agentMessage/delta" && payload.params) {
      const notification = payload.params as AgentMessageDeltaNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendAgentDelta(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "item/commandExecution/outputDelta" && payload.params) {
      const notification = payload.params as CommandExecutionOutputDeltaNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendCommandDelta(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "thread/started" && payload.params) {
      const notification = payload.params as ThreadStartedNotification;
      const selectedThread = mapThreadToThreadState(notification.thread);
      setState((previous) => ({
        ...previous,
        selectedThread: previous.selectedThreadId === notification.thread.id
          ? selectedThread
          : previous.selectedThread,
        threadList: addOrReplaceThreadListItem(previous.threadList, notification.thread),
      }));
      return;
    }
    if (payload.method === "turn/started" && payload.params) {
      const notification = payload.params as TurnStartedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: applyTurnStartedNotification(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "turn/completed" && payload.params) {
      const notification = payload.params as TurnCompletedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: applyTurnCompletedNotification(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "thread/status/changed" && payload.params) {
      const notification = payload.params as ThreadStatusChangedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: applyThreadStatusNotification(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "thread/name/updated" && payload.params) {
      const notification = payload.params as ThreadNameUpdatedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: applyThreadNameNotification(previous.selectedThread, notification),
        threadList: previous.threadList
          ? {
              ...previous.threadList,
              data: previous.threadList.data.map((thread) =>
                thread.id === notification.threadId
                  ? { ...thread, name: notification.threadName ?? null }
                  : thread,
              ),
            }
          : previous.threadList,
      }));
      return;
    }
    if (payload.method === "thread/goal/updated" && payload.params) {
      const notification = payload.params as ThreadGoalUpdatedNotification;
      setState((previous) => ({
        ...previous,
        selectedThreadGoal: previous.selectedThreadId === notification.threadId
          ? notification.goal
          : previous.selectedThreadGoal,
      }));
      return;
    }
    if (payload.method === "thread/goal/cleared" && payload.params) {
      const notification = payload.params as ThreadGoalClearedNotification;
      setState((previous) => ({
        ...previous,
        selectedThreadGoal: previous.selectedThreadId === notification.threadId
          ? null
          : previous.selectedThreadGoal,
      }));
      return;
    }
    if (payload.method === "thread/settings/updated" && payload.params) {
      const notification = payload.params as ThreadSettingsUpdatedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: applyThreadSettingsNotification(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "thread/tokenUsage/updated" && payload.params) {
      const notification = payload.params as ThreadTokenUsageUpdatedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: applyTokenUsageNotification(
          previous.selectedThread,
          notification,
        ),
      }));
      return;
    }
    if (payload.method === "thread/compacted" && payload.params) {
      const notification = payload.params as ContextCompactedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: previous.selectedThread?.threadId === notification.threadId
          ? {
              ...previous.selectedThread,
              activeTurnId: null,
              status: "idle",
            }
          : previous.selectedThread,
      }));
      return;
    }
    if (payload.method === "fs/changed" && payload.params) {
      const notification = payload.params as FsChangedNotification;
      setState((previous) => ({
        ...previous,
        filesystemChanges: [
          notification,
          ...previous.filesystemChanges.filter((item) => item.watchId !== notification.watchId),
        ].slice(0, 12),
      }));
      return;
    }
    if (payload.method === "account/updated" && payload.params) {
      const notification = payload.params as AccountUpdatedNotification;
      void client.accountRead({ refreshToken: false }).then((account) => {
        setState((previous) => ({
          ...previous,
          account,
          lastActionError: null,
        }));
      }).catch(() => undefined);
      setState((previous) => ({
        ...previous,
        lastActionError: null,
        account: previous.account
          ? {
              ...previous.account,
              account: previous.account.account?.type === "chatgpt"
                ? {
                    ...previous.account.account,
                    planType: notification.planType ?? previous.account.account.planType,
                  }
                : previous.account.account,
            }
          : previous.account,
      }));
      return;
    }
    if (payload.method === "account/rateLimits/updated" && payload.params) {
      const notification = payload.params as AccountRateLimitsUpdatedNotification;
      setState((previous) => ({
        ...previous,
        accountRateLimits: previous.accountRateLimits
          ? { ...previous.accountRateLimits, rateLimits: notification.rateLimits }
          : previous.accountRateLimits,
      }));
      return;
    }
    if (payload.method === "externalAgentConfig/import/progress" && payload.params) {
      const notification = payload.params as ExternalAgentConfigImportProgressNotification;
      setState((previous) => ({
        ...previous,
        externalAgentConfigImportStatus: {
          completed: false,
          importId: notification.importId,
          itemTypeResults: notification.itemTypeResults,
        },
        lastActionError: null,
      }));
      return;
    }
    if (payload.method === "externalAgentConfig/import/completed" && payload.params) {
      const notification = payload.params as ExternalAgentConfigImportCompletedNotification;
      setState((previous) => ({
        ...previous,
        externalAgentConfigImportStatus: {
          completed: true,
          importId: notification.importId,
          itemTypeResults: notification.itemTypeResults,
        },
        lastActionError: null,
      }));
      void client.externalAgentConfigImportReadHistories().then((externalAgentConfigImportHistories) => {
        setState((previous) => ({
          ...previous,
          externalAgentConfigImportHistories,
          lastActionError: null,
        }));
      }).catch(() => undefined);
      return;
    }
    if (payload.method === "windowsSandbox/setupCompleted" && payload.params) {
      const notification = payload.params as WindowsSandboxSetupCompletedNotification;
      void client.windowsSandboxReadiness().then((windowsSandboxReadiness) => {
        setState((previous) => ({
          ...previous,
          lastActionError: notification.success ? null : notification.error,
          windowsSandboxReadiness,
        }));
      }).catch(() => undefined);
      return;
    }
    if (payload.method === "serverRequest/resolved" && payload.params) {
      const notification = payload.params as ServerRequestResolvedNotification;
      setState((previous) => ({
        ...previous,
        pendingApprovals: previous.pendingApprovals.filter(
          (item) => item.threadId !== notification.threadId || String(item.id) !== String(notification.requestId),
        ),
      }));
      return;
    }
    if (payload.method === "item/commandExecution/requestApproval" && payload.params) {
      const params = payload.params as CommandExecutionRequestApprovalParams;
      const id = (message as { id?: string | number }).id!;
      setState((previous) => ({
        ...previous,
        pendingApprovals: [
          ...previous.pendingApprovals,
          {
            description: params.command ?? params.reason ?? "Command approval requested",
            error: null,
            id,
            itemId: params.itemId,
            kind: "command",
            method: payload.method!,
            payload: params,
            requestId: id,
            status: "pending",
            threadId: params.threadId,
            title: "命令审批",
            turnId: params.turnId,
          },
        ],
      }));
      return;
    }
    if (payload.method === "item/fileChange/requestApproval" && payload.params) {
      const params = payload.params as FileChangeRequestApprovalParams;
      const id = (message as { id?: string | number }).id!;
      setState((previous) => ({
        ...previous,
        pendingApprovals: [
          ...previous.pendingApprovals,
          {
            description: params.grantRoot ?? params.reason ?? "File change approval requested",
            error: null,
            id,
            itemId: params.itemId,
            kind: "fileChange",
            method: payload.method!,
            payload: params,
            requestId: id,
            status: "pending",
            threadId: params.threadId,
            title: "文件修改审批",
            turnId: params.turnId,
          },
        ],
      }));
      return;
    }
    if (payload.method === "item/permissions/requestApproval" && payload.params) {
      const params = payload.params as PermissionsRequestApprovalParams;
      const id = (message as { id?: string | number }).id!;
      setState((previous) => ({
        ...previous,
        pendingApprovals: [
          ...previous.pendingApprovals,
          {
            description: params.reason ?? params.cwd,
            error: null,
            id,
            itemId: params.itemId,
            kind: "permissions",
            method: payload.method!,
            payload: params,
            requestId: id,
            status: "pending",
            threadId: params.threadId,
            title: "权限审批",
            turnId: params.turnId,
          },
        ],
      }));
    }
  };

  return { handle };
}
