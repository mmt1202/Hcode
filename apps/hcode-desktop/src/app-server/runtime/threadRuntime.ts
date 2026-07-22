import type { PermissionsRequestApprovalParams } from "../../generated/app-server/v2/PermissionsRequestApprovalParams";
import type { ReviewStartParams } from "../../generated/app-server/v2/ReviewStartParams";
import type { ThreadGoalSetParams } from "../../generated/app-server/v2/ThreadGoalSetParams";
import type { ThreadListParams } from "../../generated/app-server/v2/ThreadListParams";
import type { TurnStartedNotification } from "../../generated/app-server/v2/TurnStartedNotification";
import type { UserInput } from "../../generated/app-server/v2/UserInput";
import type {
  AppServerRuntimeController,
  AppServerRuntimeState,
  AutomationRunParams,
  BotMessageRunParams,
  RuntimeMessageAttachment,
} from "../runtimeTypes";
import {
  appendPendingUserMessage,
  applyTurnStartedNotification,
  mapThreadToThreadState,
} from "../runtimeMapping";
import {
  bindRuntimeContext,
  mergeOptionalRequestError,
  optionalRequest,
  requireWorkspaceRootForAction,
  type RuntimeClient,
  type RuntimeContext,
} from "./runtimeContext";

type ThreadRuntimeController = Pick<
  AppServerRuntimeController,
  | "selectThread"
  | "listThreads"
  | "loadMoreThreads"
  | "resumeSelectedThread"
  | "forkSelectedThread"
  | "submitMessageFeedback"
  | "archiveSelectedThread"
  | "archiveThread"
  | "deleteSelectedThread"
  | "deleteThread"
  | "refreshThreadList"
  | "updateThread"
  | "setSelectedThreadName"
  | "setSelectedThreadGoal"
  | "clearSelectedThreadGoal"
  | "compactSelectedThread"
  | "runSelectedThreadShellCommand"
  | "interruptSelectedTurn"
  | "reviewCurrentThread"
  | "startThread"
  | "sendMessage"
  | "steerSelectedTurn"
  | "answerApproval"
  | "answerUserInput"
  | "answerMcpElicitation"
  | "answerDynamicToolInput"
  | "runAutomation"
  | "runBotMessage"
  | "readBotTurnResult"
>;

function messageInputs(text: string, attachments: RuntimeMessageAttachment[]): UserInput[] {
  return [
    ...(text.trim() ? [{ text: text.trim(), text_elements: [], type: "text" as const }] : []),
    ...attachments.map<UserInput>((attachment) => attachment.kind === "image"
      ? { type: "localImage", path: attachment.path }
      : attachment.kind === "skill"
        ? { type: "skill", name: attachment.name, path: attachment.path }
        : { type: "mention", name: attachment.name, path: attachment.path }),
  ];
}

function timelineAttachments(attachments: RuntimeMessageAttachment[]) {
  return attachments.map((attachment) => ({ kind: attachment.kind === "image" ? "localImage" as const : attachment.kind === "skill" ? "skill" as const : "mention" as const, label: attachment.name, source: attachment.path }));
}

function createThreadStartParams(cwd: string, modelProvider: string | null | undefined) {
  return {
    approvalPolicy: null,
    cwd,
    model: null,
    modelProvider: modelProvider ?? null,
    sandbox: null,
    serviceName: "hcode-desktop",
    threadSource: "hcode-desktop",
  };
}

function createClientUserMessageId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `hcode-${crypto.randomUUID()}`;
  }
  return `hcode-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isMissingThreadError(error: unknown) {
  return error instanceof Error && /thread\s+not\s+found/i.test(error.message);
}

function isStaleTurnError(error: unknown) {
  return error instanceof Error && /(turn\s+not\s+found|expected\s+turn|active\s+turn|turn.*(?:completed|interrupted|mismatch))/i.test(error.message);
}

export function addOrReplaceThreadListItem(
  threadList: AppServerRuntimeState["threadList"],
  thread: NonNullable<AppServerRuntimeState["threadList"]>["data"][number],
) {
  if (!threadList) {
    return { backwardsCursor: null, data: [thread], nextCursor: null };
  }
  return {
    ...threadList,
    data: [thread, ...threadList.data.filter((item) => item.id !== thread.id)],
  };
}

async function loadThreadExtras(client: RuntimeClient, threadId: string) {
  const [threadGoal, experimentalFeatures] = await Promise.all([
    optionalRequest("thread/goal/get", client.threadGoalGet({ threadId })),
    optionalRequest(
      "experimentalFeature/list",
      client.experimentalFeatureList({ cursor: null, limit: 100, threadId }),
    ),
  ]);
  return { experimentalFeatures, threadGoal };
}

export function createThreadRuntime(context: RuntimeContext): ThreadRuntimeController {
  const { clientRef, setState, stateRef, workspaceRootRef } = bindRuntimeContext(context);

  const selectThread = async (threadId: string) => {
    const client = clientRef.current;
    if (!client) {
      return;
    }

    try {
      const threadRead = await client.threadRead({ includeTurns: true, threadId });
      const { experimentalFeatures, threadGoal } = await loadThreadExtras(client, threadId);
      const selectedThread = mapThreadToThreadState(threadRead.thread);
      setState((previous) => ({
        ...previous,
        errors: [threadGoal, experimentalFeatures].reduce(
          mergeOptionalRequestError,
          previous.errors,
        ),
        experimentalFeatures: experimentalFeatures.data ?? previous.experimentalFeatures,
        lastActionError: null,
        selectedThread,
        selectedThreadGoal: threadGoal.data?.goal ?? null,
        selectedThreadId: threadId,
        threadRead,
      }));
    } catch (error) {
      if (isMissingThreadError(error)) {
        try {
          const threadList = await client.threadList({ cwd: workspaceRootRef.current, limit: 20 });
          const unavailableThreadIds = new Set([threadId]);
          const candidates = threadList.data.filter((thread) => thread.id !== threadId);
          let recovered: Awaited<ReturnType<typeof client.threadRead>> | null = null;
          for (const candidate of candidates) {
            try {
              recovered = await client.threadRead({ includeTurns: true, threadId: candidate.id });
              break;
            } catch (candidateError) {
              if (!isMissingThreadError(candidateError)) throw candidateError;
              unavailableThreadIds.add(candidate.id);
            }
          }
          const remainingThreads = threadList.data.filter((thread) => !unavailableThreadIds.has(thread.id));
          const selectedThread = recovered ? mapThreadToThreadState(recovered.thread) : null;
          const extras = recovered ? await loadThreadExtras(client, recovered.thread.id) : null;
          setState((previous) => ({
            ...previous,
            errors: extras
              ? [extras.threadGoal, extras.experimentalFeatures].reduce(mergeOptionalRequestError, previous.errors)
              : previous.errors,
            experimentalFeatures: extras?.experimentalFeatures.data ?? previous.experimentalFeatures,
            lastActionError: remainingThreads.length && !recovered
              ? "任务列表中包含已失效记录，已清理；请新建任务继续"
              : null,
            pendingApprovals: previous.pendingApprovals.filter((item) => item.threadId !== threadId),
            selectedThread,
            selectedThreadGoal: extras?.threadGoal.data?.goal ?? null,
            selectedThreadId: recovered?.thread.id ?? null,
            threadList: { ...threadList, data: remainingThreads },
            threadRead: recovered,
          }));
          return;
        } catch (recoveryError) {
          error = recoveryError;
        }
      }
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "读取任务失败",
      }));
    }
  };

  const reloadThreads = async (preferredThreadId: string | null = null) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新任务");
    }

    const workspaceRoot = workspaceRootRef.current;
    const threadList = await client.threadList({ cwd: workspaceRoot, limit: 20 });
    const selectedThreadId = preferredThreadId && threadList.data.some((thread) => thread.id === preferredThreadId)
      ? preferredThreadId
      : threadList.data[0]?.id ?? null;
    const threadRead = selectedThreadId
      ? await client.threadRead({ includeTurns: true, threadId: selectedThreadId })
      : null;
    const extras = selectedThreadId ? await loadThreadExtras(client, selectedThreadId) : null;
    const selectedThread = threadRead ? mapThreadToThreadState(threadRead.thread) : null;

    setState((previous) => ({
      ...previous,
      errors: extras
        ? [extras.threadGoal, extras.experimentalFeatures].reduce(
            mergeOptionalRequestError,
            previous.errors,
          )
        : previous.errors,
      experimentalFeatures: extras?.experimentalFeatures.data ?? previous.experimentalFeatures,
      lastActionError: null,
      selectedThread,
      selectedThreadGoal: extras?.threadGoal.data?.goal ?? null,
      selectedThreadId,
      threadList,
      threadRead,
    }));

    return { selectedThread, selectedThreadId, threadList, threadRead };
  };

  const listThreads = async (params: Omit<ThreadListParams, "cwd">) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取任务");
    }

    return client.threadList({ ...params, cwd: workspaceRootRef.current });
  };

  const loadMoreThreads = async () => {
    const client = clientRef.current;
    const currentThreadList = stateRef.current?.threadList;
    if (!client || !currentThreadList?.nextCursor) {
      return null;
    }

    const response = await client.threadList({
      cursor: currentThreadList.nextCursor,
      cwd: workspaceRootRef.current,
      limit: 20,
    });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
      threadList: previous.threadList
        ? {
            ...response,
            backwardsCursor: previous.threadList.backwardsCursor ?? response.backwardsCursor,
            data: [
              ...previous.threadList.data,
              ...response.data.filter((thread) => !previous.threadList!.data.some((existing) => existing.id === thread.id)),
            ],
          }
        : response,
    }));

    return response;
  };

  const resumeSelectedThread = async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可恢复的真实任务");
    }

    const response = await client.threadResume({ threadId });
    const { experimentalFeatures, threadGoal } = await loadThreadExtras(client, response.thread.id);
    const selectedThread = mapThreadToThreadState(response.thread);
    setState((previous) => ({
      ...previous,
      errors: [threadGoal, experimentalFeatures].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      experimentalFeatures: experimentalFeatures.data ?? previous.experimentalFeatures,
      lastActionError: null,
      selectedThread,
      selectedThreadGoal: threadGoal.data?.goal ?? null,
      selectedThreadId: response.thread.id,
      threadList: addOrReplaceThreadListItem(previous.threadList, response.thread),
      threadRead: { thread: response.thread },
    }));

    return response;
  };

  const forkSelectedThread = async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可创建侧边任务的真实任务");
    }

    const response = await client.threadFork({
      threadId,
      threadSource: "hcode-desktop",
    });
    const { experimentalFeatures, threadGoal } = await loadThreadExtras(client, response.thread.id);
    const selectedThread = mapThreadToThreadState(response.thread);
    setState((previous) => ({
      ...previous,
      errors: [threadGoal, experimentalFeatures].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      experimentalFeatures: experimentalFeatures.data ?? previous.experimentalFeatures,
      lastActionError: null,
      selectedThread,
      selectedThreadGoal: threadGoal.data?.goal ?? null,
      selectedThreadId: response.thread.id,
      threadList: addOrReplaceThreadListItem(previous.threadList, response.thread),
      threadRead: { thread: response.thread },
    }));

    return response;
  };

  const submitMessageFeedback = async (classification: "positive" | "negative", itemId: string) => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) throw new Error("没有可反馈的真实任务");
    const response = await client.feedbackUpload({
      classification,
      extraLogFiles: null,
      includeLogs: false,
      reason: null,
      tags: { itemId, source: "hcode-desktop" },
      threadId,
    });
    setState((previous) => ({ ...previous, lastActionError: null }));
    return response;
  };

  const archiveSelectedThread = async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可归档的真实任务");
    }

    return archiveThread(threadId);
  };

  const archiveThread = async (threadId: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法归档任务");
    }

    const response = await client.threadArchive({ threadId });
    await reloadThreads(null);
    return response;
  };

  const deleteSelectedThread = async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可删除的真实任务");
    }

    return deleteThread(threadId);
  };

  const deleteThread = async (threadId: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法删除任务");
    }

    const response = await client.threadDelete({ threadId });
    await reloadThreads(null);
    return response;
  };

  const refreshThreadList = async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新任务列表");
    }

    await reloadThreads(null);
    return stateRef.current?.threadList ?? { backwardsCursor: null, data: [], nextCursor: null };
  };

  const updateThread = async (threadId: string, updates: { cwd?: string; name?: string }) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法更新任务");
    }

    if (updates.name !== undefined) {
      const response = await client.threadSetName({ name: updates.name.trim(), threadId });
      setState((previous) => ({
        ...previous,
        lastActionError: null,
        selectedThread: previous.selectedThread && previous.selectedThread.threadId === threadId
          ? { ...previous.selectedThread, title: updates.name!.trim() }
          : previous.selectedThread,
        threadList: previous.threadList
          ? {
              ...previous.threadList,
              data: previous.threadList.data.map((thread) =>
                thread.id === threadId ? { ...thread, name: updates.name!.trim() } : thread
              ),
            }
          : previous.threadList,
        threadRead: previous.threadRead && previous.threadRead.thread.id === threadId
          ? { thread: { ...previous.threadRead.thread, name: updates.name!.trim() } }
          : previous.threadRead,
      }));
      return response;
    }

    if (updates.cwd !== undefined) {
      // app-server 当前没有单独修改对话 cwd 的接口；如需移动项目，
      // 需要复制/重建对话或扩展后端能力。这里先不执行实际操作。
      return;
    }

    return;
  };

  const setSelectedThreadName = async (name: string) => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    const trimmed = name.trim();
    if (!client || !threadId) {
      throw new Error("没有可重命名的真实任务");
    }
    if (!trimmed) {
      throw new Error("任务名称不能为空");
    }

    const response = await client.threadSetName({ name: trimmed, threadId });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
      selectedThread: previous.selectedThread
        ? { ...previous.selectedThread, title: trimmed }
        : previous.selectedThread,
      threadList: previous.threadList
        ? {
            ...previous.threadList,
            data: previous.threadList.data.map((thread) =>
              thread.id === threadId ? { ...thread, name: trimmed } : thread,
            ),
          }
        : previous.threadList,
      threadRead: previous.threadRead
        ? { ...previous.threadRead, thread: { ...previous.threadRead.thread, name: trimmed } }
        : previous.threadRead,
    }));

    return response;
  };

  const setSelectedThreadGoal = async (params: Omit<ThreadGoalSetParams, "threadId">) => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可设置目标的真实任务");
    }

    const response = await client.threadGoalSet({ ...params, threadId });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
      selectedThreadGoal: response.goal,
    }));

    return response;
  };

  const clearSelectedThreadGoal = async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可清除目标的真实任务");
    }

    const response = await client.threadGoalClear({ threadId });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
      selectedThreadGoal: response.cleared ? null : previous.selectedThreadGoal,
    }));

    return response;
  };

  const compactSelectedThread = async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可压缩上下文的真实任务");
    }

    const response = await client.threadCompactStart({ threadId });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
      selectedThread: previous.selectedThread
        ? { ...previous.selectedThread, status: "active" }
        : previous.selectedThread,
    }));

    return response;
  };

  const runSelectedThreadShellCommand = async (command: string) => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    const trimmed = command.trim();
    if (!client || !threadId) {
      throw new Error("没有可执行 shell command 的真实任务");
    }
    if (!trimmed) {
      throw new Error("Shell command 不能为空");
    }

    const response = await client.threadShellCommand({ command: trimmed, threadId });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
    }));

    return response;
  };

  const interruptSelectedTurn = async () => {
    const client = clientRef.current;
    const thread = stateRef.current?.selectedThread;
    if (!client || !thread?.threadId || !thread.activeTurnId) {
      throw new Error("当前真实任务没有运行中的 turn");
    }

    const response = await client.turnInterrupt({
      threadId: thread.threadId,
      turnId: thread.activeTurnId,
    });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
      selectedThread: previous.selectedThread
        ? { ...previous.selectedThread, activeTurnId: null, status: "interrupting" }
        : previous.selectedThread,
    }));

    return response;
  };

  const reviewCurrentThread = async (params: Omit<ReviewStartParams, "threadId">) => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可 review 的真实任务");
    }

    const response = await client.reviewStart({
      ...params,
      threadId,
    });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
      selectedThread: applyTurnStartedNotification(previous.selectedThread, {
        threadId: response.reviewThreadId,
        turn: response.turn,
      }),
    }));

    return response;
  };

  const startThread = async (cwd?: string) => {
    const client = clientRef.current;
    if (!client) {
      return;
    }

    try {
      const currentState = stateRef.current;
      const workspaceRoot = cwd?.trim()
        ?? requireWorkspaceRootForAction(
          workspaceRootRef.current,
          "新建任务",
        );
      const response = await client.threadStart(
        createThreadStartParams(workspaceRoot, currentState?.config?.config.model_provider),
      );
      const { experimentalFeatures, threadGoal } = await loadThreadExtras(client, response.thread.id);
      const selectedThread = mapThreadToThreadState(response.thread);
      setState((previous) => ({
        ...previous,
        errors: [threadGoal, experimentalFeatures].reduce(
          mergeOptionalRequestError,
          previous.errors,
        ),
        experimentalFeatures: experimentalFeatures.data ?? previous.experimentalFeatures,
        lastActionError: null,
        selectedThread,
        selectedThreadGoal: threadGoal.data?.goal ?? null,
        selectedThreadId: response.thread.id,
        threadList: addOrReplaceThreadListItem(previous.threadList, response.thread),
        threadRead: { thread: response.thread },
      }));
    } catch (error) {
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "新建任务失败",
      }));
    }
  };

  const sendMessage = async (text: string, attachments?: RuntimeMessageAttachment[]) => {
    const client = clientRef.current;
    const resolvedAttachments = attachments ?? [];
    if (!client || (!text.trim() && resolvedAttachments.length === 0)) {
      return;
    }

    const trimmed = text.trim();
    const clientUserMessageId = createClientUserMessageId();
    const currentState = stateRef.current;
    const workspaceRoot = requireWorkspaceRootForAction(
      workspaceRootRef.current,
      "发送消息",
    );
    let threadId = currentState?.selectedThreadId ?? null;
    let activeTurnId = currentState?.selectedThread?.activeTurnId ?? null;
    if (!threadId) {
      const started = await client.threadStart(
        createThreadStartParams(workspaceRoot, currentState?.config?.config.model_provider),
      );
      threadId = started.thread.id;
      const selectedThread = mapThreadToThreadState(started.thread);
      activeTurnId = selectedThread.activeTurnId ?? null;
      setState((previous) => ({
        ...previous,
        selectedThread,
        selectedThreadGoal: null,
        selectedThreadId: threadId,
        threadList: addOrReplaceThreadListItem(previous.threadList, started.thread),
        threadRead: { thread: started.thread },
      }));
    }

    setState((previous) => ({
      ...previous,
      selectedThread: appendPendingUserMessage(
        previous.selectedThread,
        clientUserMessageId,
        trimmed,
        activeTurnId ? "steer" : "start",
        timelineAttachments(resolvedAttachments),
      ),
    }));

    const input = messageInputs(trimmed, resolvedAttachments);
    try {
      if (activeTurnId) {
        await client.turnSteer({
          clientUserMessageId,
          expectedTurnId: activeTurnId,
          input,
          threadId,
        });
        return;
      }

      await client.turnStart({ clientUserMessageId, input, threadId });
    } catch (error) {
      if (isMissingThreadError(error)) {
        try {
          const staleThreadId = threadId;
          const started = await client.threadStart(
            createThreadStartParams(workspaceRoot, currentState?.config?.config.model_provider),
          );
          const selectedThread = appendPendingUserMessage(
            mapThreadToThreadState(started.thread),
            clientUserMessageId,
            trimmed,
            "start",
            timelineAttachments(resolvedAttachments),
          );
          setState((previous) => ({
            ...previous,
            lastActionError: null,
            pendingApprovals: previous.pendingApprovals.filter((item) => item.threadId !== staleThreadId),
            selectedThread,
            selectedThreadGoal: null,
            selectedThreadId: started.thread.id,
            threadList: addOrReplaceThreadListItem(
              previous.threadList ? {
                ...previous.threadList,
                data: previous.threadList.data.filter((item) => item.id !== staleThreadId),
              } : null,
              started.thread,
            ),
            threadRead: { thread: started.thread },
          }));
          await client.turnStart({ clientUserMessageId, input, threadId: started.thread.id });
          return;
        } catch (retryError) {
          error = retryError;
        }
      }
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "发送失败",
        selectedThread: previous.selectedThread ? {
          ...previous.selectedThread,
          items: previous.selectedThread.items.filter((item) => item.id !== clientUserMessageId),
        } : null,
      }));
      throw error;
    }
  };

  const steerSelectedTurn = async (text: string, attachments: RuntimeMessageAttachment[] = []) => {
    const client = clientRef.current;
    const thread = stateRef.current?.selectedThread;
    const trimmed = text.trim();
    if (!client || !thread?.threadId || !thread.activeTurnId) {
      throw new Error("当前真实任务没有运行中的 turn");
    }
    if (!trimmed && attachments.length === 0) {
      throw new Error("追加要求不能为空");
    }

    const clientUserMessageId = createClientUserMessageId();
    setState((previous) => ({
      ...previous,
      selectedThread: appendPendingUserMessage(
        previous.selectedThread,
        clientUserMessageId,
        trimmed,
        "steer",
        timelineAttachments(attachments),
      ),
    }));

    try {
      const response = await client.turnSteer({
        clientUserMessageId,
        expectedTurnId: thread.activeTurnId,
        input: messageInputs(trimmed, attachments),
        threadId: thread.threadId,
      });
      setState((previous) => ({ ...previous, lastActionError: null }));
      return response;
    } catch (error) {
      if (isMissingThreadError(error)) {
        try {
          const started = await client.threadStart(createThreadStartParams(
            requireWorkspaceRootForAction(workspaceRootRef.current, "恢复失效任务"),
            stateRef.current?.config?.config.model_provider,
          ));
          const selectedThread = appendPendingUserMessage(mapThreadToThreadState(started.thread), clientUserMessageId, trimmed, "start", timelineAttachments(attachments));
          setState((previous) => ({
            ...previous,
            lastActionError: null,
            pendingApprovals: previous.pendingApprovals.filter((item) => item.threadId !== thread.threadId),
            selectedThread,
            selectedThreadGoal: null,
            selectedThreadId: started.thread.id,
            threadList: addOrReplaceThreadListItem(previous.threadList ? {
              ...previous.threadList,
              data: previous.threadList.data.filter((item) => item.id !== thread.threadId),
            } : null, started.thread),
            threadRead: { thread: started.thread },
          }));
          return await client.turnStart({ clientUserMessageId, input: messageInputs(trimmed, attachments), threadId: started.thread.id });
        } catch (retryError) {
          error = retryError;
        }
      }
      if (isStaleTurnError(error)) {
        try {
          const refreshed = await client.threadRead({ includeTurns: true, threadId: thread.threadId });
          const selectedThread = mapThreadToThreadState(refreshed.thread);
          const activeTurnId = selectedThread.activeTurnId;
          setState((previous) => ({
            ...previous,
            lastActionError: null,
            selectedThread: appendPendingUserMessage(selectedThread, clientUserMessageId, trimmed, activeTurnId ? "steer" : "start", timelineAttachments(attachments)),
            threadRead: refreshed,
          }));
          if (activeTurnId) return await client.turnSteer({
            clientUserMessageId,
            expectedTurnId: activeTurnId,
            input: messageInputs(trimmed, attachments),
            threadId: thread.threadId,
          });
          return await client.turnStart({ clientUserMessageId, input: messageInputs(trimmed, attachments), threadId: thread.threadId });
        } catch (retryError) {
          error = retryError;
        }
      }
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "追加要求失败",
        selectedThread: previous.selectedThread ? {
          ...previous.selectedThread,
          items: previous.selectedThread.items.filter((item) => item.id !== clientUserMessageId),
        } : null,
      }));
      throw error;
    }
  };

  const runAutomation = async ({ cwd, prompt, title }: AutomationRunParams) => {
    const client = clientRef.current;
    const normalizedCwd = cwd.trim();
    const normalizedPrompt = prompt.trim();
    const normalizedTitle = title.trim();
    if (!client) {
      throw new Error("app-server 未连接，无法运行已安排任务");
    }
    if (!normalizedCwd || !normalizedPrompt || !normalizedTitle) {
      throw new Error("已安排任务缺少名称、工作区或指令");
    }

    const started = await client.threadStart({
      ...createThreadStartParams(normalizedCwd, stateRef.current?.config?.config.model_provider),
      threadSource: "automation",
    });
    await client.threadSetName({ name: normalizedTitle, threadId: started.thread.id });
    const clientUserMessageId = createClientUserMessageId();
    const response = await client.turnStart({
      clientUserMessageId,
      input: [{ text: normalizedPrompt, text_elements: [], type: "text" }],
      threadId: started.thread.id,
    });
    const thread = { ...started.thread, name: normalizedTitle };
    setState((previous) => ({
      ...previous,
      lastActionError: null,
      threadList: addOrReplaceThreadListItem(previous.threadList, thread),
    }));

    return { threadId: started.thread.id, turnId: response.turn.id };
  };

  const runBotMessage = async ({ cwd, messageId, platform, senderId, text, threadId, title }: BotMessageRunParams) => {
    const client = clientRef.current;
    const normalizedCwd = cwd.trim();
    const normalizedText = text.trim();
    if (!client) {
      throw new Error("app-server 未连接，无法处理 Bot 消息");
    }
    if (!normalizedCwd || !normalizedText || !messageId.trim() || !senderId.trim()) {
      throw new Error("Bot 消息缺少工作区、消息 ID、发送者或正文");
    }

    let targetThreadId = threadId?.trim() || null;
    if (targetThreadId) {
      const existing = await client.threadRead({ includeTurns: true, threadId: targetThreadId });
      if (existing.thread.turns.some((turn) => turn.status === "inProgress")) {
        throw new Error("映射的 Bot 任务仍在运行，消息将在控制服务中继续排队");
      }
    } else {
      const started = await client.threadStart({
        ...createThreadStartParams(normalizedCwd, stateRef.current?.config?.config.model_provider),
        threadSource: `bot:${platform}`,
      });
      targetThreadId = started.thread.id;
      const threadName = title.trim() || `${platform} · ${senderId}`;
      await client.threadSetName({ name: threadName, threadId: targetThreadId });
      const thread = { ...started.thread, name: threadName };
      setState((previous) => ({
        ...previous,
        lastActionError: null,
        threadList: addOrReplaceThreadListItem(previous.threadList, thread),
      }));
    }

    const response = await client.turnStart({
      clientUserMessageId: `hcode-bot-${platform}-${messageId}`,
      input: [{ text: normalizedText, text_elements: [], type: "text" }],
      threadId: targetThreadId,
    });
    return { threadId: targetThreadId, turnId: response.turn.id };
  };

  const readBotTurnResult = async (threadId: string, turnId: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 Bot 任务结果");
    }
    const response = await client.threadRead({ includeTurns: true, threadId });
    const turn = response.thread.turns.find((item) => item.id === turnId);
    if (!turn) {
      throw new Error("Bot 任务对应的 turn 不存在");
    }
    const agentMessages = turn.items.filter((item) => item.type === "agentMessage");
    const finalMessage = [...agentMessages].reverse().find((item) => item.phase === "final_answer")
      ?? agentMessages.at(-1);
    return {
      error: turn.error?.message ?? null,
      status: turn.status,
      text: finalMessage?.text.trim() || null,
    };
  };

  const answerApproval = (id: string | number, decision: "accept" | "acceptForSession" | "acceptAlways" | "decline") => {
    const client = clientRef.current;
    const approval = context.getState().pendingApprovals.find((item) => String(item.id) === String(id));
    if (!client || !approval) {
      return;
    }
    const requestId = approval.id;

    if (decision === "acceptAlways") {
      const payload = approval.payload as {
        proposedExecpolicyAmendment?: unknown;
        proposedNetworkPolicyAmendments?: unknown[] | null;
      };
      const canPersist = approval.method === "item/commandExecution/requestApproval"
        && Boolean(payload.proposedExecpolicyAmendment || payload.proposedNetworkPolicyAmendments?.length);
      if (!canPersist) {
        setState((previous) => ({
          ...previous,
          pendingApprovals: previous.pendingApprovals.map((item) => String(item.id) === String(id)
            ? { ...item, error: "app-server 未提供可持久化策略，不能将本次审批伪装成始终允许", status: "failed" }
            : item),
        }));
        return;
      }
    }

    setState((previous) => ({
      ...previous,
      lastActionError: null,
      pendingApprovals: previous.pendingApprovals.map((item) =>
        String(item.id) === String(id) ? { ...item, error: null, status: "submitting" } : item,
      ),
    }));

    try {
      if (approval.method === "item/commandExecution/requestApproval") {
        const payload = approval.payload as import("../../generated/app-server/v2/CommandExecutionRequestApprovalParams").CommandExecutionRequestApprovalParams;
        const finalDecision = decision === "acceptAlways" && payload.proposedExecpolicyAmendment
          ? { acceptWithExecpolicyAmendment: { execpolicy_amendment: payload.proposedExecpolicyAmendment } }
          : decision === "acceptAlways" && payload.proposedNetworkPolicyAmendments?.[0]
            ? { applyNetworkPolicyAmendment: { network_policy_amendment: payload.proposedNetworkPolicyAmendments[0] } }
            : decision === "acceptAlways" ? "acceptForSession" : decision;
        client.respond(requestId, { decision: finalDecision });
      } else if (approval.method === "item/fileChange/requestApproval") {
        client.respond(requestId, { decision: decision === "acceptAlways" ? "acceptForSession" : decision });
      } else if (approval.method === "item/permissions/requestApproval") {
        const payload = approval.payload as PermissionsRequestApprovalParams;
        client.respond(requestId, {
          permissions: decision !== "decline"
            ? {
                fileSystem: payload.permissions.fileSystem ?? undefined,
                network: payload.permissions.network ?? undefined,
              }
            : {},
          scope: decision === "acceptForSession" || decision === "acceptAlways" ? "session" : "turn",
        });
      }
    } catch (error) {
      setState((previous) => ({
        ...previous,
        pendingApprovals: previous.pendingApprovals.map((item) =>
          String(item.id) === String(id)
            ? { ...item, error: error instanceof Error ? error.message : "提交审批失败", status: "failed" }
            : item,
        ),
      }));
    }
  };

  const answerMcpElicitation = (id: string | number, action: "accept" | "decline" | "cancel", content?: unknown) => {
    const client = clientRef.current;
    const interaction = context.getState().pendingApprovals.find((item) => String(item.id) === String(id));
    if (!client || interaction?.method !== "mcpServer/elicitation/request") return;
    setState((previous) => ({
      ...previous,
      pendingApprovals: previous.pendingApprovals.map((item) => String(item.id) === String(id)
        ? { ...item, error: null, status: "submitting" }
        : item),
    }));
    try {
      client.respond(interaction.requestId, { _meta: null, action, content: action === "accept" ? content ?? {} : null });
    } catch (error) {
      setState((previous) => ({
        ...previous,
        pendingApprovals: previous.pendingApprovals.map((item) => String(item.id) === String(id)
          ? { ...item, error: error instanceof Error ? error.message : "提交 MCP 请求失败", status: "failed" }
          : item),
      }));
    }
  };

  const answerDynamicToolInput = (id: string | number, output: string, success: boolean) => {
    const client = clientRef.current;
    const interaction = context.getState().pendingApprovals.find((item) => String(item.id) === String(id));
    if (!client || interaction?.method !== "item/tool/call") return;
    setState((previous) => ({
      ...previous,
      pendingApprovals: previous.pendingApprovals.map((item) => String(item.id) === String(id)
        ? { ...item, error: null, status: "submitting" }
        : item),
    }));
    try {
      client.respond(interaction.requestId, { contentItems: [{ text: output, type: "inputText" }], success });
    } catch (error) {
      setState((previous) => ({
        ...previous,
        pendingApprovals: previous.pendingApprovals.map((item) => String(item.id) === String(id)
          ? { ...item, error: error instanceof Error ? error.message : "提交动态工具输入失败", status: "failed" }
          : item),
      }));
    }
  };

  const answerUserInput = (id: string | number, answers: Record<string, string[]>) => {
    const client = clientRef.current;
    const interaction = context.getState().pendingApprovals.find((item) => String(item.id) === String(id));
    if (!client || interaction?.method !== "item/tool/requestUserInput") return;

    setState((previous) => ({
      ...previous,
      lastActionError: null,
      pendingApprovals: previous.pendingApprovals.map((item) =>
        String(item.id) === String(id) ? { ...item, error: null, status: "submitting" } : item,
      ),
    }));

    try {
      client.respond(interaction.requestId, {
        answers: Object.fromEntries(Object.entries(answers).map(([questionId, values]) => [questionId, { answers: values }])),
      });
    } catch (error) {
      setState((previous) => ({
        ...previous,
        pendingApprovals: previous.pendingApprovals.map((item) =>
          String(item.id) === String(id)
            ? { ...item, error: error instanceof Error ? error.message : "提交回答失败", status: "failed" }
            : item,
        ),
      }));
    }
  };

  return {
    selectThread,
    listThreads,
    loadMoreThreads,
    resumeSelectedThread,
    forkSelectedThread,
    submitMessageFeedback,
    archiveSelectedThread,
    archiveThread,
    deleteSelectedThread,
    deleteThread,
    refreshThreadList,
    updateThread,
    setSelectedThreadName,
    setSelectedThreadGoal,
    clearSelectedThreadGoal,
    compactSelectedThread,
    runSelectedThreadShellCommand,
    interruptSelectedTurn,
    reviewCurrentThread,
    startThread,
    sendMessage,
    steerSelectedTurn,
    runAutomation,
    runBotMessage,
    readBotTurnResult,
    answerApproval,
    answerUserInput,
    answerMcpElicitation,
    answerDynamicToolInput,
  };
}
