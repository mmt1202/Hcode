import type { AccountRateLimitsUpdatedNotification } from "../../generated/app-server/v2/AccountRateLimitsUpdatedNotification";
import type { AccountUpdatedNotification } from "../../generated/app-server/v2/AccountUpdatedNotification";
import type { AgentMessageDeltaNotification } from "../../generated/app-server/v2/AgentMessageDeltaNotification";
import type { CommandExecutionOutputDeltaNotification } from "../../generated/app-server/v2/CommandExecutionOutputDeltaNotification";
import type { CommandExecOutputDeltaNotification } from "../../generated/app-server/v2/CommandExecOutputDeltaNotification";
import type { CommandExecutionRequestApprovalParams } from "../../generated/app-server/v2/CommandExecutionRequestApprovalParams";
import type { ContextCompactedNotification } from "../../generated/app-server/v2/ContextCompactedNotification";
import type { ExternalAgentConfigImportCompletedNotification } from "../../generated/app-server/v2/ExternalAgentConfigImportCompletedNotification";
import type { ExternalAgentConfigImportProgressNotification } from "../../generated/app-server/v2/ExternalAgentConfigImportProgressNotification";
import type { FileChangeRequestApprovalParams } from "../../generated/app-server/v2/FileChangeRequestApprovalParams";
import type { FileChangePatchUpdatedNotification } from "../../generated/app-server/v2/FileChangePatchUpdatedNotification";
import type { FsChangedNotification } from "../../generated/app-server/v2/FsChangedNotification";
import type { ItemCompletedNotification } from "../../generated/app-server/v2/ItemCompletedNotification";
import type { ItemStartedNotification } from "../../generated/app-server/v2/ItemStartedNotification";
import type { ErrorNotification } from "../../generated/app-server/v2/ErrorNotification";
import type { WarningNotification } from "../../generated/app-server/v2/WarningNotification";
import type { GuardianWarningNotification } from "../../generated/app-server/v2/GuardianWarningNotification";
import type { ConfigWarningNotification } from "../../generated/app-server/v2/ConfigWarningNotification";
import type { DeprecationNoticeNotification } from "../../generated/app-server/v2/DeprecationNoticeNotification";
import type { WindowsWorldWritableWarningNotification } from "../../generated/app-server/v2/WindowsWorldWritableWarningNotification";
import type { AccountLoginCompletedNotification } from "../../generated/app-server/v2/AccountLoginCompletedNotification";
import type { ModelReroutedNotification } from "../../generated/app-server/v2/ModelReroutedNotification";
import type { ModelSafetyBufferingUpdatedNotification } from "../../generated/app-server/v2/ModelSafetyBufferingUpdatedNotification";
import type { McpServerOauthLoginCompletedNotification } from "../../generated/app-server/v2/McpServerOauthLoginCompletedNotification";
import type { McpServerStatusUpdatedNotification } from "../../generated/app-server/v2/McpServerStatusUpdatedNotification";
import type { AppListUpdatedNotification } from "../../generated/app-server/v2/AppListUpdatedNotification";
import type { ItemGuardianApprovalReviewStartedNotification } from "../../generated/app-server/v2/ItemGuardianApprovalReviewStartedNotification";
import type { ItemGuardianApprovalReviewCompletedNotification } from "../../generated/app-server/v2/ItemGuardianApprovalReviewCompletedNotification";
import type { HookStartedNotification } from "../../generated/app-server/v2/HookStartedNotification";
import type { HookCompletedNotification } from "../../generated/app-server/v2/HookCompletedNotification";
import type { ModelVerificationNotification } from "../../generated/app-server/v2/ModelVerificationNotification";
import type { DynamicToolCallParams } from "../../generated/app-server/v2/DynamicToolCallParams";
import type { McpServerElicitationRequestParams } from "../../generated/app-server/v2/McpServerElicitationRequestParams";
import type { McpToolCallProgressNotification } from "../../generated/app-server/v2/McpToolCallProgressNotification";
import type { PermissionsRequestApprovalParams } from "../../generated/app-server/v2/PermissionsRequestApprovalParams";
import type { ReasoningSummaryTextDeltaNotification } from "../../generated/app-server/v2/ReasoningSummaryTextDeltaNotification";
import type { ReasoningTextDeltaNotification } from "../../generated/app-server/v2/ReasoningTextDeltaNotification";
import type { ServerRequestResolvedNotification } from "../../generated/app-server/v2/ServerRequestResolvedNotification";
import type { ThreadGoalClearedNotification } from "../../generated/app-server/v2/ThreadGoalClearedNotification";
import type { ThreadGoalUpdatedNotification } from "../../generated/app-server/v2/ThreadGoalUpdatedNotification";
import type { ThreadNameUpdatedNotification } from "../../generated/app-server/v2/ThreadNameUpdatedNotification";
import type { ThreadSettingsUpdatedNotification } from "../../generated/app-server/v2/ThreadSettingsUpdatedNotification";
import type { ThreadStartedNotification } from "../../generated/app-server/v2/ThreadStartedNotification";
import type { ThreadStatusChangedNotification } from "../../generated/app-server/v2/ThreadStatusChangedNotification";
import type { ThreadTokenUsageUpdatedNotification } from "../../generated/app-server/v2/ThreadTokenUsageUpdatedNotification";
import type { ToolRequestUserInputParams } from "../../generated/app-server/v2/ToolRequestUserInputParams";
import type { TurnCompletedNotification } from "../../generated/app-server/v2/TurnCompletedNotification";
import type { TurnStartedNotification } from "../../generated/app-server/v2/TurnStartedNotification";
import type { TurnPlanUpdatedNotification } from "../../generated/app-server/v2/TurnPlanUpdatedNotification";
import type { TurnDiffUpdatedNotification } from "../../generated/app-server/v2/TurnDiffUpdatedNotification";
import type { PlanDeltaNotification } from "../../generated/app-server/v2/PlanDeltaNotification";
import type { TerminalInteractionNotification } from "../../generated/app-server/v2/TerminalInteractionNotification";
import type { WindowsSandboxSetupCompletedNotification } from "../../generated/app-server/v2/WindowsSandboxSetupCompletedNotification";
import {
  appendAgentDelta,
  appendRuntimeEvent,
  appendCommandDelta,
  appendMcpToolProgress,
  appendReasoningDelta,
  applyFileChangePatchUpdate,
  appendOrReplaceItem,
  applyThreadNameNotification,
  applyThreadSettingsNotification,
  applyThreadStatusNotification,
  applyTokenUsageNotification,
  applyTurnCompletedNotification,
  applyTurnStartedNotification,
  mapThreadToThreadState,
  normalizeTurnError,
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

  const refreshVisibleThreads = () => {
    void client.threadList({ cwd: context.workspaceRootRef.current, limit: 20 }).then((threadList) => {
      setState((previous) => ({ ...previous, threadList }));
    }).catch(() => undefined);
  };

  const handle = (message: unknown) => {
    
    if (!message || typeof message !== "object") {
      return;
    }
    const payload = message as { method?: string; params?: unknown };
    if ((payload.method === "thread/archived" || payload.method === "thread/deleted" || payload.method === "thread/closed" || payload.method === "thread/unarchived") && payload.params) {
      const notification = payload.params as { threadId: string };
      const removesVisibleTask = payload.method !== "thread/unarchived";
      setState((previous) => ({
        ...previous,
        selectedThread: removesVisibleTask && previous.selectedThreadId === notification.threadId ? null : previous.selectedThread,
        selectedThreadId: removesVisibleTask && previous.selectedThreadId === notification.threadId ? null : previous.selectedThreadId,
        threadRead: removesVisibleTask && previous.selectedThreadId === notification.threadId ? null : previous.threadRead,
        threadList: removesVisibleTask && previous.threadList ? {
          ...previous.threadList,
          data: previous.threadList.data.filter((thread) => thread.id !== notification.threadId),
        } : previous.threadList,
      }));
      refreshVisibleThreads();
      return;
    }
    if (payload.method === "error" && payload.params) {
      const notification = payload.params as ErrorNotification;
      setState((previous) => ({
        ...previous,
        lastActionError: notification.willRetry ? null : notification.error.message,
        selectedThread: previous.selectedThread?.threadId === notification.threadId ? {
          ...previous.selectedThread,
          lastTurnError: normalizeTurnError(notification.error),
          lastTurnStatus: notification.willRetry ? "inProgress" : "failed",
        } : previous.selectedThread,
      }));
      return;
    }
    if (payload.method === "warning" && payload.params) {
      const notification = payload.params as WarningNotification;
      setState((previous) => ({
        ...previous,
        lastActionError: notification.threadId ? previous.lastActionError : notification.message,
        selectedThread: notification.threadId ? appendRuntimeEvent(previous.selectedThread, {
          description: notification.message,
          id: `warning:${Date.now()}`,
          status: "warning",
          threadId: notification.threadId,
          title: "Runtime 警告",
        }) : previous.selectedThread,
      }));
      return;
    }
    if (payload.method === "guardianWarning" && payload.params) {
      const notification = payload.params as GuardianWarningNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendRuntimeEvent(previous.selectedThread, {
          description: notification.message,
          id: `guardian-warning:${Date.now()}`,
          status: "warning",
          threadId: notification.threadId,
          title: "安全检查提醒",
        }),
      }));
      return;
    }
    if (payload.method === "configWarning" && payload.params) {
      const notification = payload.params as ConfigWarningNotification;
      setState((previous) => ({
        ...previous,
        lastActionError: [notification.summary, notification.details, notification.path].filter(Boolean).join(" · "),
      }));
      return;
    }
    if (payload.method === "deprecationNotice" && payload.params) {
      const notification = payload.params as DeprecationNoticeNotification;
      setState((previous) => ({
        ...previous,
        lastActionError: [notification.summary, notification.details].filter(Boolean).join(" · "),
      }));
      return;
    }
    if (payload.method === "windows/worldWritableWarning" && payload.params) {
      const notification = payload.params as WindowsWorldWritableWarningNotification;
      const samples = notification.samplePaths.slice(0, 3).join("、");
      const remainder = notification.extraCount > 0 ? `，另有 ${notification.extraCount} 项` : "";
      setState((previous) => ({
        ...previous,
        lastActionError: notification.failedScan
          ? "未能完成 Windows 目录权限安全检查"
          : `检测到所有用户均可写入的敏感目录：${samples}${remainder}`,
      }));
      return;
    }
    if (payload.method === "model/rerouted" && payload.params) {
      const notification = payload.params as ModelReroutedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendRuntimeEvent(previous.selectedThread, {
          description: `检测到高风险网络安全活动，模型已从 ${notification.fromModel} 切换为 ${notification.toModel}。`,
          id: `model-rerouted:${notification.turnId}`,
          status: "warning",
          threadId: notification.threadId,
          title: "模型已自动切换",
          turnId: notification.turnId,
        }),
      }));
      return;
    }
    if (payload.method === "model/safetyBuffering/updated" && payload.params) {
      const notification = payload.params as ModelSafetyBufferingUpdatedNotification;
      if (!notification.showBufferingUi) return;
      setState((previous) => ({
        ...previous,
        selectedThread: appendRuntimeEvent(previous.selectedThread, {
          description: [notification.reasons.join("；"), notification.fasterModel ? `可切换到 ${notification.fasterModel} 以加快响应。` : ""].filter(Boolean).join(" "),
          id: `model-buffering:${notification.turnId}`,
          status: "running",
          threadId: notification.threadId,
          title: "模型正在进行安全处理",
          turnId: notification.turnId,
        }),
      }));
      return;
    }
    if (payload.method === "app/list/updated" && payload.params) {
      const notification = payload.params as AppListUpdatedNotification;
      setState((previous) => ({
        ...previous,
        apps: { data: notification.data, nextCursor: null },
      }));
      return;
    }
    if (payload.method === "skills/changed") {
      const cwd = context.workspaceRootRef.current ?? context.stateRef.current?.selectedThread?.cwd;
      void client.skillsList({ cwds: cwd ? [cwd] : [], forceReload: true }).then((skills) => {
        setState((previous) => ({ ...previous, skills }));
      }).catch((error) => {
        setState((previous) => ({ ...previous, lastActionError: error instanceof Error ? error.message : "Skills 刷新失败" }));
      });
      return;
    }
    if (payload.method === "mcpServer/startupStatus/updated" && payload.params) {
      const notification = payload.params as McpServerStatusUpdatedNotification;
      void client.mcpServerStatusList({ threadId: notification.threadId }).then((mcpServers) => {
        setState((previous) => ({ ...previous, lastActionError: notification.error, mcpServers }));
      }).catch(() => undefined);
      return;
    }
    if (payload.method === "mcpServer/oauthLogin/completed" && payload.params) {
      const notification = payload.params as McpServerOauthLoginCompletedNotification;
      void client.mcpServerStatusList({ threadId: notification.threadId }).then((mcpServers) => {
        setState((previous) => ({
          ...previous,
          lastActionError: notification.success ? null : notification.error ?? `${notification.name} OAuth 登录失败`,
          mcpServers,
        }));
      }).catch(() => undefined);
      return;
    }
    if (payload.method === "item/autoApprovalReview/started" && payload.params) {
      const notification = payload.params as ItemGuardianApprovalReviewStartedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendRuntimeEvent(previous.selectedThread, {
          description: guardianActionDescription(notification.action),
          id: `guardian-review:${notification.reviewId}`,
          status: "running",
          threadId: notification.threadId,
          title: "正在执行安全审查",
          turnId: notification.turnId,
        }),
      }));
      return;
    }
    if (payload.method === "item/autoApprovalReview/completed" && payload.params) {
      const notification = payload.params as ItemGuardianApprovalReviewCompletedNotification;
      const risk = notification.review.riskLevel ? `风险：${notification.review.riskLevel}` : "";
      setState((previous) => ({
        ...previous,
        selectedThread: appendRuntimeEvent(previous.selectedThread, {
          description: [guardianActionDescription(notification.action), risk, notification.review.rationale].filter(Boolean).join(" · "),
          id: `guardian-review:${notification.reviewId}`,
          status: notification.review.status,
          threadId: notification.threadId,
          title: "安全审查完成",
          turnId: notification.turnId,
        }),
      }));
      return;
    }
    if ((payload.method === "hook/started" || payload.method === "hook/completed") && payload.params) {
      const notification = payload.params as HookStartedNotification | HookCompletedNotification;
      const completed = payload.method === "hook/completed";
      setState((previous) => ({
        ...previous,
        selectedThread: notification.threadId ? appendRuntimeEvent(previous.selectedThread, {
          description: [notification.run.eventName, notification.run.sourcePath, notification.run.statusMessage].filter(Boolean).join(" · "),
          id: `hook:${notification.run.id}`,
          status: completed ? notification.run.status : "running",
          threadId: notification.threadId,
          title: completed ? "Hook 执行完成" : "正在执行 Hook",
          turnId: notification.turnId,
        }) : previous.selectedThread,
      }));
      return;
    }
    if (payload.method === "model/verification" && payload.params) {
      const notification = payload.params as ModelVerificationNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendRuntimeEvent(previous.selectedThread, {
          description: notification.verifications.includes("trustedAccessForCyber") ? "当前模型请求正在验证可信网络安全访问权限。" : "当前模型请求需要额外验证。",
          id: `model-verification:${notification.turnId}`,
          status: "running",
          threadId: notification.threadId,
          title: "模型访问验证",
          turnId: notification.turnId,
        }),
      }));
      return;
    }
    if (payload.method === "item/started" && payload.params) {
      const notification = payload.params as ItemStartedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendOrReplaceItem(previous.selectedThread, notification),
      }));
      return;
    }
    if (payload.method === "turn/plan/updated" && payload.params) {
      const notification = payload.params as TurnPlanUpdatedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: previous.selectedThread?.threadId === notification.threadId ? {
          ...previous.selectedThread,
          activePlan: {
            explanation: notification.explanation,
            steps: notification.plan,
            turnId: notification.turnId,
          },
          planHistory: [
            ...(previous.selectedThread.planHistory ?? []).filter((entry) => entry.turnId !== notification.turnId || JSON.stringify(entry.steps) !== JSON.stringify(notification.plan)),
            {
              explanation: notification.explanation,
              steps: notification.plan,
              turnId: notification.turnId,
              updatedAt: Date.now(),
            },
          ].slice(-20),
        } : previous.selectedThread,
      }));
      return;
    }
    if (payload.method === "turn/diff/updated" && payload.params) {
      const notification = payload.params as TurnDiffUpdatedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: previous.selectedThread?.threadId === notification.threadId
          ? { ...previous.selectedThread, turnDiff: notification.diff }
          : previous.selectedThread,
      }));
      return;
    }
    if (payload.method === "item/plan/delta" && payload.params) {
      const notification = payload.params as PlanDeltaNotification;
      setState((previous) => {
        const thread = previous.selectedThread;
        if (!thread || thread.threadId !== notification.threadId) return previous;
        const existing = thread.items.find((item) => item.id === notification.itemId && item.type === "plan");
        const items = existing
          ? thread.items.map((item) => item.id === notification.itemId && item.type === "plan"
            ? { ...item, source: "notification" as const, text: `${item.text}${notification.delta}` }
            : item)
          : [...thread.items, {
              createdAt: Date.now(),
              id: notification.itemId,
              key: `${notification.threadId}:${notification.itemId}`,
              protocolItemId: notification.itemId,
              source: "notification" as const,
              text: notification.delta,
              threadId: notification.threadId,
              turnId: notification.turnId,
              type: "plan" as const,
            }];
        return { ...previous, selectedThread: { ...thread, items } };
      });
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
    if (payload.method === "item/fileChange/patchUpdated" && payload.params) {
      const notification = payload.params as FileChangePatchUpdatedNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: applyFileChangePatchUpdate(previous.selectedThread, notification),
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
    if ((payload.method === "item/reasoning/summaryTextDelta" || payload.method === "item/reasoning/textDelta") && payload.params) {
      const notification = payload.params as ReasoningSummaryTextDeltaNotification | ReasoningTextDeltaNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendReasoningDelta(previous.selectedThread, notification),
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
    if (payload.method === "item/commandExecution/terminalInteraction" && payload.params) {
      const notification = payload.params as TerminalInteractionNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: previous.selectedThread?.threadId === notification.threadId ? {
          ...previous.selectedThread,
          items: previous.selectedThread.items.map((item) => item.id === notification.itemId && item.type === "commandExecution"
            ? { ...item, output: `${item.output}${item.output.endsWith("\n") || !item.output ? "" : "\n"}> ${notification.stdin}\n` }
            : item),
        } : previous.selectedThread,
      }));
      return;
    }
    if (payload.method === "command/exec/outputDelta" && payload.params) {
      const notification = payload.params as CommandExecOutputDeltaNotification;
      context.commandOutputHandlersRef.current.get(notification.processId)?.(notification);
      return;
    }
    if (payload.method === "item/mcpToolCall/progress" && payload.params) {
      const notification = payload.params as McpToolCallProgressNotification;
      setState((previous) => ({
        ...previous,
        selectedThread: appendMcpToolProgress(previous.selectedThread, notification),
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
      const currentState = context.getState();
      const threadTitle = currentState.selectedThread?.threadId === notification.threadId
        ? currentState.selectedThread.title
        : currentState.threadList?.data.find((thread) => thread.id === notification.threadId)?.name
          ?? currentState.threadList?.data.find((thread) => thread.id === notification.threadId)?.preview
          ?? "HCode 任务";
      const finalMessage = [...notification.turn.items].reverse().find((item) => item.type === "agentMessage");
      const notificationBody = notification.turn.error?.message
        ?? (finalMessage?.type === "agentMessage" ? finalMessage.text.trim().slice(0, 220) : "任务已经完成");
      setState((previous) => ({
        ...previous,
        selectedThread: applyTurnCompletedNotification(previous.selectedThread, notification),
      }));
      // A turn can finish before the optimistic selected-thread state has caught
      // up with `thread/started`.  The notification alone is then insufficient
      // to render the completed user/agent items.  Re-read the persisted thread
      // as a completion fallback so the transcript always converges on the
      // app-server source of truth.
      void client.threadRead({ includeTurns: true, threadId: notification.threadId }).then((threadRead) => {
        setState((previous) => previous.selectedThreadId === notification.threadId
          ? {
              ...previous,
              selectedThread: mapThreadToThreadState(threadRead.thread),
              threadList: addOrReplaceThreadListItem(previous.threadList, threadRead.thread),
              threadRead,
            }
          : previous);
      }).catch(() => undefined);
      if ((document.hidden || !document.hasFocus()) && window.hcodeDesktop?.notify) {
        void window.hcodeDesktop.notify({
          body: notificationBody,
          title: notification.turn.status === "failed" ? `${threadTitle} · 执行失败` : notification.turn.status === "interrupted" ? `${threadTitle} · 已停止` : `${threadTitle} · 已完成`,
        });
      }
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
    if (payload.method === "account/login/completed" && payload.params) {
      const notification = payload.params as AccountLoginCompletedNotification;
      if (notification.success) {
        void client.accountRead({ refreshToken: true }).then((account) => {
          setState((previous) => ({ ...previous, account, lastActionError: null }));
        }).catch((error: unknown) => {
          setState((previous) => ({ ...previous, lastActionError: error instanceof Error ? error.message : "登录完成，但刷新账号信息失败" }));
        });
      } else {
        setState((previous) => ({ ...previous, lastActionError: notification.error ?? "Provider 登录失败" }));
      }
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
          ...previous.pendingApprovals.filter((approval) => String(approval.id) !== String(id)),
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
          ...previous.pendingApprovals.filter((approval) => String(approval.id) !== String(id)),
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
          ...previous.pendingApprovals.filter((approval) => String(approval.id) !== String(id)),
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
      return;
    }
    if (payload.method === "item/tool/requestUserInput" && payload.params) {
      const params = payload.params as ToolRequestUserInputParams;
      const id = (message as { id?: string | number }).id!;
      setState((previous) => ({
        ...previous,
        pendingApprovals: [
          ...previous.pendingApprovals.filter((interaction) => String(interaction.id) !== String(id)),
          {
            description: params.questions.map((question) => question.question).join(" · "),
            error: null,
            id,
            itemId: params.itemId,
            kind: "toolUserInput",
            method: payload.method!,
            payload: params,
            requestId: id,
            status: "pending",
            threadId: params.threadId,
            title: "需要你的回答",
            turnId: params.turnId,
          },
        ],
      }));
      return;
    }
    if (payload.method === "mcpServer/elicitation/request" && payload.params) {
      const params = payload.params as McpServerElicitationRequestParams;
      const id = (message as { id?: string | number }).id!;
      setState((previous) => ({
        ...previous,
        pendingApprovals: [
          ...previous.pendingApprovals.filter((interaction) => String(interaction.id) !== String(id)),
          {
            description: params.message,
            error: null,
            id,
            itemId: null,
            kind: "mcpElicitation",
            method: payload.method!,
            payload: params,
            requestId: id,
            status: "pending",
            threadId: params.threadId,
            title: `${params.serverName} 请求输入`,
            turnId: params.turnId,
          },
        ],
      }));
      return;
    }
    if (payload.method === "item/tool/call" && payload.params) {
      const params = payload.params as DynamicToolCallParams;
      const id = (message as { id?: string | number }).id!;
      setState((previous) => ({
        ...previous,
        pendingApprovals: [
          ...previous.pendingApprovals.filter((interaction) => String(interaction.id) !== String(id)),
          {
            description: `动态工具需要客户端提供输入：${JSON.stringify(params.arguments)}`,
            error: null,
            id,
            itemId: params.callId,
            kind: "dynamicToolInput",
            method: payload.method!,
            payload: params,
            requestId: id,
            status: "pending",
            threadId: params.threadId,
            title: `${params.namespace ? `${params.namespace}.` : ""}${params.tool}`,
            turnId: params.turnId,
          },
        ],
      }));
      return;
    }
  };

  return { handle };
}

function guardianActionDescription(action: ItemGuardianApprovalReviewStartedNotification["action"]) {
  if (action.type === "command") return `${action.command} · ${action.cwd}`;
  if (action.type === "execve") return `${[action.program, ...action.argv].join(" ")} · ${action.cwd}`;
  if (action.type === "applyPatch") return `修改 ${action.files.length} 个文件 · ${action.cwd}`;
  if (action.type === "networkAccess") return `${action.protocol}://${action.host}:${action.port}`;
  if (action.type === "mcpToolCall") return `${action.connectorName ?? action.server} · ${action.toolTitle ?? action.toolName}`;
  return action.reason ?? "请求扩展权限";
}
