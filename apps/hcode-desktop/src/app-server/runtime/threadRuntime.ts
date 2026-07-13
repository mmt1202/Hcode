import type { PermissionsRequestApprovalParams } from "../../generated/app-server/v2/PermissionsRequestApprovalParams";
import type { ReviewStartParams } from "../../generated/app-server/v2/ReviewStartParams";
import type { ThreadGoalSetParams } from "../../generated/app-server/v2/ThreadGoalSetParams";
import type { ThreadListParams } from "../../generated/app-server/v2/ThreadListParams";
import type { TurnStartedNotification } from "../../generated/app-server/v2/TurnStartedNotification";
import type { AppServerRuntimeController, AppServerRuntimeState } from "../runtimeTypes";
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
  | "archiveSelectedThread"
  | "deleteSelectedThread"
  | "setSelectedThreadName"
  | "setSelectedThreadGoal"
  | "clearSelectedThreadGoal"
  | "compactSelectedThread"
  | "runSelectedThreadShellCommand"
  | "interruptSelectedTurn"
  | "reviewCurrentThread"
  | "startThread"
  | "sendMessage"
  | "answerApproval"
>;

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
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "读取线程失败",
      }));
    }
  };

  const reloadThreads = async (preferredThreadId: string | null = null) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新线程");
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
      throw new Error("app-server 未连接，无法读取线程");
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
      throw new Error("没有可恢复的真实线程");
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
      throw new Error("没有可 fork 的真实线程");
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

  const archiveSelectedThread = async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可归档的真实线程");
    }

    const response = await client.threadArchive({ threadId });
    await reloadThreads(null);
    return response;
  };

  const deleteSelectedThread = async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可删除的真实线程");
    }

    const response = await client.threadDelete({ threadId });
    await reloadThreads(null);
    return response;
  };

  const setSelectedThreadName = async (name: string) => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    const trimmed = name.trim();
    if (!client || !threadId) {
      throw new Error("没有可重命名的真实线程");
    }
    if (!trimmed) {
      throw new Error("线程名称不能为空");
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
      throw new Error("没有可设置目标的真实线程");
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
      throw new Error("没有可清除目标的真实线程");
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
      throw new Error("没有可压缩上下文的真实线程");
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
      throw new Error("没有可执行 shell command 的真实线程");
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
      throw new Error("当前真实线程没有运行中的 turn");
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
      throw new Error("没有可 review 的真实线程");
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

  const startThread = async () => {
    const client = clientRef.current;
    if (!client) {
      return;
    }

    try {
      const currentState = stateRef.current;
      const workspaceRoot = requireWorkspaceRootForAction(
        workspaceRootRef.current,
        "新建会话",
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
      }));
    } catch (error) {
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "新建会话失败",
      }));
    }
  };

  const sendMessage = async (text: string) => {
    const client = clientRef.current;
    if (!client || !text.trim()) {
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
      }));
    }

    setState((previous) => ({
      ...previous,
      selectedThread: appendPendingUserMessage(
        previous.selectedThread,
        clientUserMessageId,
        trimmed,
      ),
    }));

    const input = [{ text: trimmed, text_elements: [], type: "text" as const }];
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
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "发送失败",
      }));
      throw error;
    }
  };

  const answerApproval = (id: string | number, decision: "accept" | "decline") => {
    const client = clientRef.current;
    const approval = context.getState().pendingApprovals.find((item) => String(item.id) === String(id));
    if (!client || !approval) {
      return;
    }
    const requestId = approval.id;

    setState((previous) => ({
      ...previous,
      lastActionError: null,
      pendingApprovals: previous.pendingApprovals.map((item) =>
        String(item.id) === String(id) ? { ...item, error: null, status: "submitting" } : item,
      ),
    }));

    try {
      if (approval.method === "item/commandExecution/requestApproval") {
        client.respond(requestId, { decision });
      } else if (approval.method === "item/fileChange/requestApproval") {
        client.respond(requestId, { decision });
      } else if (approval.method === "item/permissions/requestApproval") {
        const payload = approval.payload as PermissionsRequestApprovalParams;
        client.respond(requestId, {
          permissions: decision === "accept"
            ? {
                fileSystem: payload.permissions.fileSystem ?? undefined,
                network: payload.permissions.network ?? undefined,
              }
            : {},
          scope: "turn",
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

  return {
    selectThread,
    listThreads,
    loadMoreThreads,
    resumeSelectedThread,
    forkSelectedThread,
    archiveSelectedThread,
    deleteSelectedThread,
    setSelectedThreadName,
    setSelectedThreadGoal,
    clearSelectedThreadGoal,
    compactSelectedThread,
    runSelectedThreadShellCommand,
    interruptSelectedTurn,
    reviewCurrentThread,
    startThread,
    sendMessage,
    answerApproval,
  };
}
