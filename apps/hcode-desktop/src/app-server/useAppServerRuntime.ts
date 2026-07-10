import { useCallback, useEffect, useRef, useState } from "react";
import type { AccountRateLimitsUpdatedNotification } from "../generated/app-server/v2/AccountRateLimitsUpdatedNotification";
import type { AccountUpdatedNotification } from "../generated/app-server/v2/AccountUpdatedNotification";
import type { AgentMessageDeltaNotification } from "../generated/app-server/v2/AgentMessageDeltaNotification";
import type { CommandExecParams } from "../generated/app-server/v2/CommandExecParams";
import type { CommandExecutionOutputDeltaNotification } from "../generated/app-server/v2/CommandExecutionOutputDeltaNotification";
import type { CommandExecutionRequestApprovalParams } from "../generated/app-server/v2/CommandExecutionRequestApprovalParams";
import type { ConfigValueWriteParams } from "../generated/app-server/v2/ConfigValueWriteParams";
import type { ContextCompactedNotification } from "../generated/app-server/v2/ContextCompactedNotification";
import type { ExperimentalFeatureEnablementSetParams } from "../generated/app-server/v2/ExperimentalFeatureEnablementSetParams";
import type { ExternalAgentConfigDetectParams } from "../generated/app-server/v2/ExternalAgentConfigDetectParams";
import type { ExternalAgentConfigImportParams } from "../generated/app-server/v2/ExternalAgentConfigImportParams";
import type { ExternalAgentConfigImportCompletedNotification } from "../generated/app-server/v2/ExternalAgentConfigImportCompletedNotification";
import type { ExternalAgentConfigImportProgressNotification } from "../generated/app-server/v2/ExternalAgentConfigImportProgressNotification";
import type { FileChangeRequestApprovalParams } from "../generated/app-server/v2/FileChangeRequestApprovalParams";
import type { FsChangedNotification } from "../generated/app-server/v2/FsChangedNotification";
import type { FsCopyParams } from "../generated/app-server/v2/FsCopyParams";
import type { FsCreateDirectoryParams } from "../generated/app-server/v2/FsCreateDirectoryParams";
import type { FsGetMetadataParams } from "../generated/app-server/v2/FsGetMetadataParams";
import type { FsRemoveParams } from "../generated/app-server/v2/FsRemoveParams";
import type { FsReadDirectoryParams } from "../generated/app-server/v2/FsReadDirectoryParams";
import type { FsReadFileParams } from "../generated/app-server/v2/FsReadFileParams";
import type { FsUnwatchParams } from "../generated/app-server/v2/FsUnwatchParams";
import type { FsWatchParams } from "../generated/app-server/v2/FsWatchParams";
import type { FsWriteFileParams } from "../generated/app-server/v2/FsWriteFileParams";
import type { FuzzyFileSearchParams } from "../generated/app-server/FuzzyFileSearchParams";
import type { GetAuthStatusParams } from "../generated/app-server/GetAuthStatusParams";
import type { GetConversationSummaryParams } from "../generated/app-server/GetConversationSummaryParams";
import type { GitDiffToRemoteParams } from "../generated/app-server/GitDiffToRemoteParams";
import type { HcodeBotControlParams } from "../generated/app-server/v2/HcodeBotControlParams";
import type { HcodeDiagnosticsSummarizeParams } from "../generated/app-server/v2/HcodeDiagnosticsSummarizeParams";
import type { HcodeDocsSearchParams } from "../generated/app-server/v2/HcodeDocsSearchParams";
import type { HcodeMigrationGenerateParams } from "../generated/app-server/v2/HcodeMigrationGenerateParams";
import type { HcodeMigrationPlanParams } from "../generated/app-server/v2/HcodeMigrationPlanParams";
import type { HcodeProjectAnalyzeParams } from "../generated/app-server/v2/HcodeProjectAnalyzeParams";
import type { HcodeProviderRecommendParams } from "../generated/app-server/v2/HcodeProviderRecommendParams";
import type { HcodeSecretValueDeleteParams } from "../generated/app-server/v2/HcodeSecretValueDeleteParams";
import type { HcodeSecretValueStatusParams } from "../generated/app-server/v2/HcodeSecretValueStatusParams";
import type { HcodeSecretValueWriteParams } from "../generated/app-server/v2/HcodeSecretValueWriteParams";
import type { HcodeSecretsWriteParams } from "../generated/app-server/v2/HcodeSecretsWriteParams";
import type { HcodeToolsBuildCommandParams } from "../generated/app-server/v2/HcodeToolsBuildCommandParams";
import type { HcodeToolsDetectParams } from "../generated/app-server/v2/HcodeToolsDetectParams";
import type { ItemCompletedNotification } from "../generated/app-server/v2/ItemCompletedNotification";
import type { ItemStartedNotification } from "../generated/app-server/v2/ItemStartedNotification";
import type { MarketplaceAddParams } from "../generated/app-server/v2/MarketplaceAddParams";
import type { MarketplaceRemoveParams } from "../generated/app-server/v2/MarketplaceRemoveParams";
import type { MarketplaceUpgradeParams } from "../generated/app-server/v2/MarketplaceUpgradeParams";
import type { McpResourceReadParams } from "../generated/app-server/v2/McpResourceReadParams";
import type { McpServerOauthLoginParams } from "../generated/app-server/v2/McpServerOauthLoginParams";
import type { McpServerToolCallParams } from "../generated/app-server/v2/McpServerToolCallParams";
import type { PermissionsRequestApprovalParams } from "../generated/app-server/v2/PermissionsRequestApprovalParams";
import type { PluginInstallParams } from "../generated/app-server/v2/PluginInstallParams";
import type { PluginReadParams } from "../generated/app-server/v2/PluginReadParams";
import type { PluginUninstallParams } from "../generated/app-server/v2/PluginUninstallParams";
import type { ReviewStartParams } from "../generated/app-server/v2/ReviewStartParams";
import type { SkillsConfigWriteParams } from "../generated/app-server/v2/SkillsConfigWriteParams";
import type { SkillsExtraRootsSetParams } from "../generated/app-server/v2/SkillsExtraRootsSetParams";
import type { ServerRequestResolvedNotification } from "../generated/app-server/v2/ServerRequestResolvedNotification";
import type { ThreadGoalClearedNotification } from "../generated/app-server/v2/ThreadGoalClearedNotification";
import type { ThreadGoalSetParams } from "../generated/app-server/v2/ThreadGoalSetParams";
import type { ThreadGoalUpdatedNotification } from "../generated/app-server/v2/ThreadGoalUpdatedNotification";
import type { ThreadListParams } from "../generated/app-server/v2/ThreadListParams";
import type { ThreadNameUpdatedNotification } from "../generated/app-server/v2/ThreadNameUpdatedNotification";
import type { ThreadSettingsUpdatedNotification } from "../generated/app-server/v2/ThreadSettingsUpdatedNotification";
import type { ThreadStartedNotification } from "../generated/app-server/v2/ThreadStartedNotification";
import type { ThreadStatusChangedNotification } from "../generated/app-server/v2/ThreadStatusChangedNotification";
import type { ThreadTokenUsageUpdatedNotification } from "../generated/app-server/v2/ThreadTokenUsageUpdatedNotification";
import type { TurnCompletedNotification } from "../generated/app-server/v2/TurnCompletedNotification";
import type { TurnStartedNotification } from "../generated/app-server/v2/TurnStartedNotification";
import type { WindowsSandboxSetupCompletedNotification } from "../generated/app-server/v2/WindowsSandboxSetupCompletedNotification";
import type { WindowsSandboxSetupStartParams } from "../generated/app-server/v2/WindowsSandboxSetupStartParams";
import type { AppServerRuntimeController, AppServerRuntimeState } from "./runtimeTypes";
import { parseHCodeDeepLink } from "./deepLinks";
import {
  appendAgentDelta,
  appendCommandDelta,
  appendOrReplaceItem,
  appendPendingUserMessage,
  applyThreadNameNotification,
  applyThreadSettingsNotification,
  applyThreadStatusNotification,
  applyTokenUsageNotification,
  applyTurnCompletedNotification,
  applyTurnStartedNotification,
  mapThreadToThreadState,
} from "./runtimeMapping";
import { createRuntimeClient } from "./runtimeClient";
import { createWebSocketTransportWithRetry, defaultAppServerWebSocketUrl } from "./webSocketTransport";

const defaultDocsIndex = "knowledge/openharmony-docs-index.json";
type RuntimeClient = ReturnType<typeof createRuntimeClient>;

async function optionalRequest<T>(label: string, request: Promise<T>) {
  try {
    return { data: await request, error: null, label };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown request failure",
      label,
    };
  }
}

function mergeOptionalRequestError(
  errors: Record<string, string>,
  result: { error: string | null; label: string },
) {
  if (result.error) {
    return { ...errors, [result.label]: result.error };
  }

  return Object.fromEntries(
    Object.entries(errors).filter(([key]) => key !== result.label),
  );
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

function normalizeWorkspaceRoot(value: string | null | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function resolveWorkspaceRoot(
  requestedCwd: string | null | undefined,
  desktopRuntime: AppServerRuntimeState["connection"]["desktopRuntime"],
) {
  return normalizeWorkspaceRoot(requestedCwd)
    ?? normalizeWorkspaceRoot(desktopRuntime?.documentsPath)
    ?? normalizeWorkspaceRoot(desktopRuntime?.homePath)
    ?? normalizeWorkspaceRoot(desktopRuntime?.userDataPath)
    ?? null;
}

function workspaceRootsParam(workspaceRoot: string | null | undefined) {
  return workspaceRoot ? [workspaceRoot] : [];
}

function unavailableOptionalRequest(label: string, error: string) {
  return Promise.resolve({ data: null, error, label });
}

function requireWorkspaceRootForAction(
  workspaceRoot: string | null | undefined,
  action: string,
) {
  if (workspaceRoot) {
    return workspaceRoot;
  }

  throw new Error(`请选择工作区后再${action}`);
}

function createClientUserMessageId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `hcode-${crypto.randomUUID()}`;
  }

  return `hcode-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function addOrReplaceThreadListItem(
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

function uniqueRecentDeepLinks(links: string[]) {
  const unique: string[] = [];
  for (const link of links) {
    const normalized = link.trim();
    if (!normalized) {
      continue;
    }

    const existingIndex = unique.indexOf(normalized);
    if (existingIndex !== -1) {
      unique.splice(existingIndex, 1);
    }
    unique.push(normalized);
  }
  return unique.slice(-20);
}

function threadIdFromDeepLink(link: string) {
  const target = parseHCodeDeepLink(link);
  return target?.type === "thread" ? target.threadId : null;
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

export function useAppServerRuntime(cwd?: string | null): AppServerRuntimeController {
  const requestedWorkspaceRoot = normalizeWorkspaceRoot(cwd);
  const workspaceRootRef = useRef<string | null>(requestedWorkspaceRoot);
  const clientRef = useRef<ReturnType<typeof createRuntimeClient> | null>(null);
  const lastHandledDeepLinkRef = useRef<string | null>(null);
  const pendingDesktopDeepLinksRef = useRef<string[]>([]);
  const pendingWorkspaceFilesRef = useRef<string[]>([]);
  const stateRef = useRef<AppServerRuntimeState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<AppServerRuntimeState>({
    account: null,
    accountRateLimits: null,
    accountUsage: null,
    apps: null,
    config: null,
    configRequirements: null,
    connection: {
      codexHome: null,
      desktopRuntime: null,
      errorMessage: null,
      platformOs: null,
      status: "connecting",
      url: "resolving",
      userAgent: null,
      workspaceRoot: requestedWorkspaceRoot,
    },
    docsSummary: null,
    errors: {},
    experimentalFeatures: null,
    externalAgentConfigDetection: null,
    externalAgentConfigImportHistories: null,
    externalAgentConfigImportStatus: null,
    filesystemChanges: [],
    botConfig: null,
    botStatus: null,
    hcodeSettings: null,
    hooks: null,
    authStatus: null,
    gitDiffToRemote: null,
    lastActionError: null,
    mcpServers: null,
    modelList: null,
    modelProviderCapabilities: null,
    permissionProfiles: null,
    pendingApprovals: [],
    plugins: null,
    providerConfig: null,
    providerDefaults: null,
    secrets: null,
    selectedThread: null,
    selectedThreadGoal: null,
    selectedThreadId: null,
    skills: null,
    threadList: null,
    threadRead: null,
    windowsSandboxReadiness: null,
  });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    workspaceRootRef.current = state.connection.workspaceRoot;
  }, [state.connection.workspaceRoot]);

  const selectThread = useCallback(async (threadId: string) => {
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
  }, []);

  const desktopDeepLinkSignature = state.connection.desktopRuntime?.pendingDeepLinks.join("\n") ?? "";

  useEffect(() => {
    const links = state.connection.desktopRuntime?.pendingDeepLinks ?? [];
    const threadLink = [...links].reverse().find((link) => threadIdFromDeepLink(link));
    if (!threadLink || lastHandledDeepLinkRef.current === threadLink || !clientRef.current) {
      return;
    }

    const threadId = threadIdFromDeepLink(threadLink);
    if (!threadId) {
      return;
    }

    lastHandledDeepLinkRef.current = threadLink;
    void selectThread(threadId);
  }, [desktopDeepLinkSignature, selectThread, state.connection.status]);

  const refresh = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  const reloadThreads = useCallback(async (preferredThreadId: string | null = null) => {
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
  }, []);

  const listThreads = useCallback(async (params: Omit<ThreadListParams, "cwd">) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取线程");
    }

    return client.threadList({ ...params, cwd: workspaceRootRef.current });
  }, []);

  const loadMoreThreads = useCallback(async () => {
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
  }, []);

  const resumeSelectedThread = useCallback(async () => {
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
  }, []);

  const forkSelectedThread = useCallback(async () => {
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
  }, []);

  const archiveSelectedThread = useCallback(async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可归档的真实线程");
    }

    const response = await client.threadArchive({ threadId });
    await reloadThreads(null);
    return response;
  }, [reloadThreads]);

  const deleteSelectedThread = useCallback(async () => {
    const client = clientRef.current;
    const threadId = stateRef.current?.selectedThreadId;
    if (!client || !threadId) {
      throw new Error("没有可删除的真实线程");
    }

    const response = await client.threadDelete({ threadId });
    await reloadThreads(null);
    return response;
  }, [reloadThreads]);

  const setSelectedThreadName = useCallback(async (name: string) => {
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
  }, []);

  const setSelectedThreadGoal = useCallback(async (params: Omit<ThreadGoalSetParams, "threadId">) => {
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
  }, []);

  const clearSelectedThreadGoal = useCallback(async () => {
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
  }, []);

  const compactSelectedThread = useCallback(async () => {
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
  }, []);

  const runSelectedThreadShellCommand = useCallback(async (command: string) => {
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
  }, []);

  const interruptSelectedTurn = useCallback(async () => {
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
  }, []);

  const saveBotConfig = useCallback(async (configToml: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 Bot 配置");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeBotConfigWrite({ configToml });
    const botConfig = await client.hcodeBotConfigRead({});
    const botStatus = await optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({}));
    const settings = await (workspaceRoot
      ? optionalRequest(
          "hcodeSettings/read",
          client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
        )
      : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"));

    setState((previous) => ({
      ...previous,
      botConfig,
      botStatus: botStatus.data ?? previous.botStatus,
      errors: mergeOptionalRequestError(
        mergeOptionalRequestError(previous.errors, settings),
        botStatus,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
    }));

    return response;
  }, []);

  const writeConfigValue = useCallback(async (params: ConfigValueWriteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存配置");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.configValueWrite(params);
    const config = await client.configRead({ cwd: workspaceRoot, includeLayers: true });
    setState((previous) => ({
      ...previous,
      config,
      lastActionError: null,
    }));
    return response;
  }, []);

  const refreshCapabilityState = useCallback(async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新能力状态");
    }

    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [
      mcpServers,
      modelList,
      modelProviderCapabilities,
      apps,
      skills,
      plugins,
      permissionProfiles,
      configRequirements,
      hooks,
      providerConfig,
      providerDefaults,
      docsSummary,
      secrets,
      botStatus,
      botConfig,
      hcodeSettings,
      authStatus,
      gitDiffToRemote,
      externalAgentConfigImportHistories,
      windowsSandboxReadiness,
      experimentalFeatures,
    ] = await Promise.all([
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("model/list", client.modelList({ includeHidden: false, limit: 100 })),
      optionalRequest("modelProvider/capabilities/read", client.modelProviderCapabilitiesRead({})),
      optionalRequest("app/list", client.appList({ forceRefetch: true, limit: 50, threadId })),
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
      optionalRequest("permissionProfile/list", client.permissionProfileList({ cursor: null, cwd: workspaceRoot, limit: 100 })),
      optionalRequest("configRequirements/read", client.configRequirementsRead()),
      optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeProvider/defaults/list", client.hcodeProviderDefaultsList({ limit: 50 })),
      optionalRequest(
        "hcodeDocs/index/summary",
        client.hcodeDocsIndexSummary({ indexJson: defaultDocsIndex }),
      ),
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({})),
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
      optionalRequest("getAuthStatus", client.getAuthStatus({ includeToken: false, refreshToken: false })),
      workspaceRoot
        ? optionalRequest("gitDiffToRemote", client.gitDiffToRemote({ cwd: workspaceRoot }))
        : unavailableOptionalRequest("gitDiffToRemote", "未选择工作区，无法读取 Git diff"),
      optionalRequest("externalAgentConfig/import/readHistories", client.externalAgentConfigImportReadHistories()),
      optionalRequest("windowsSandbox/readiness", client.windowsSandboxReadiness()),
      optionalRequest("experimentalFeature/list", client.experimentalFeatureList({ cursor: null, limit: 100, threadId })),
    ]);

    setState((previous) => ({
      ...previous,
      apps: apps.data ?? previous.apps,
      configRequirements: configRequirements.data ?? previous.configRequirements,
      errors: [
        mcpServers,
        modelList,
        modelProviderCapabilities,
        apps,
        skills,
        plugins,
        permissionProfiles,
        configRequirements,
        hooks,
        providerConfig,
        providerDefaults,
        docsSummary,
        secrets,
        botStatus,
        botConfig,
        hcodeSettings,
        authStatus,
        gitDiffToRemote,
        externalAgentConfigImportHistories,
        windowsSandboxReadiness,
        experimentalFeatures,
      ].reduce(mergeOptionalRequestError, previous.errors),
      authStatus: authStatus.data ?? previous.authStatus,
      botConfig: botConfig.data ?? previous.botConfig,
      botStatus: botStatus.data ?? previous.botStatus,
      docsSummary: docsSummary.data ?? previous.docsSummary,
      experimentalFeatures: experimentalFeatures.data ?? previous.experimentalFeatures,
      externalAgentConfigImportHistories: externalAgentConfigImportHistories.data ?? previous.externalAgentConfigImportHistories,
      gitDiffToRemote: gitDiffToRemote.data ?? previous.gitDiffToRemote,
      hcodeSettings: hcodeSettings.data ?? previous.hcodeSettings,
      hooks: hooks.data ?? previous.hooks,
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      modelList: modelList.data ?? previous.modelList,
      modelProviderCapabilities: modelProviderCapabilities.data ?? previous.modelProviderCapabilities,
      permissionProfiles: permissionProfiles.data ?? previous.permissionProfiles,
      plugins: plugins.data ?? previous.plugins,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      providerDefaults: providerDefaults.data ?? previous.providerDefaults,
      secrets: secrets.data ?? previous.secrets,
      skills: skills.data ?? previous.skills,
      windowsSandboxReadiness: windowsSandboxReadiness.data ?? previous.windowsSandboxReadiness,
    }));
  }, []);

  const refreshAccountState = useCallback(async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新账户状态");
    }

    const [account, accountUsage, accountRateLimits] = await Promise.all([
      optionalRequest("account/read", client.accountRead({ refreshToken: false })),
      optionalRequest("account/usage/read", client.accountUsageRead()),
      optionalRequest("account/rateLimits/read", client.accountRateLimitsRead()),
    ]);

    setState((previous) => ({
      ...previous,
      account: account.data ?? previous.account,
      accountRateLimits: accountRateLimits.data ?? previous.accountRateLimits,
      accountUsage: accountUsage.data ?? previous.accountUsage,
      errors: [account, accountUsage, accountRateLimits].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      lastActionError: null,
    }));
  }, []);

  const setExperimentalFeatureEnablement = useCallback(async (params: ExperimentalFeatureEnablementSetParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存实验功能");
    }

    const response = await client.experimentalFeatureEnablementSet(params);
    const experimentalFeatures = await optionalRequest(
      "experimentalFeature/list",
      client.experimentalFeatureList({
        cursor: null,
        limit: 100,
        threadId: stateRef.current?.selectedThreadId ?? null,
      }),
    );

    setState((previous) => ({
      ...previous,
      errors: mergeOptionalRequestError(previous.errors, experimentalFeatures),
      experimentalFeatures: experimentalFeatures.data ?? previous.experimentalFeatures,
      lastActionError: null,
    }));

    return response;
  }, []);

  const startWindowsSandboxSetup = useCallback(async (params: WindowsSandboxSetupStartParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法启动 Windows sandbox 设置");
    }

    const response = await client.windowsSandboxSetupStart(params);
    const windowsSandboxReadiness = await optionalRequest(
      "windowsSandbox/readiness",
      client.windowsSandboxReadiness(),
    );

    setState((previous) => ({
      ...previous,
      errors: mergeOptionalRequestError(previous.errors, windowsSandboxReadiness),
      lastActionError: null,
      windowsSandboxReadiness: windowsSandboxReadiness.data ?? previous.windowsSandboxReadiness,
    }));

    return response;
  }, []);

  const detectExternalAgentConfig = useCallback(async (params: ExternalAgentConfigDetectParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法检测外部 AI 应用配置");
    }

    const response = await client.externalAgentConfigDetect(params);
    setState((previous) => ({
      ...previous,
      externalAgentConfigDetection: response,
      lastActionError: null,
    }));
    return response;
  }, []);

  const importExternalAgentConfig = useCallback(async (params: ExternalAgentConfigImportParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法导入外部 AI 应用配置");
    }

    const response = await client.externalAgentConfigImport(params);
    setState((previous) => ({
      ...previous,
      externalAgentConfigImportStatus: { completed: false, importId: response.importId, itemTypeResults: [] },
      lastActionError: null,
    }));

    const histories = await optionalRequest(
      "externalAgentConfig/import/readHistories",
      client.externalAgentConfigImportReadHistories(),
    );
    setState((previous) => ({
      ...previous,
      errors: mergeOptionalRequestError(previous.errors, histories),
      externalAgentConfigImportHistories: histories.data ?? previous.externalAgentConfigImportHistories,
      lastActionError: null,
    }));
    return response;
  }, []);

  const readExternalAgentImportHistories = useCallback(async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取导入历史");
    }

    const response = await client.externalAgentConfigImportReadHistories();
    setState((previous) => ({
      ...previous,
      externalAgentConfigImportHistories: response,
      lastActionError: null,
    }));
    return response;
  }, []);

  const copyPath = useCallback(async (params: FsCopyParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法复制路径");
    }

    return client.fsCopy(params);
  }, []);

  const readFsDirectory = useCallback(async (params: FsReadDirectoryParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取目录");
    }

    return client.fsReadDirectory(params);
  }, []);

  const readFsFile = useCallback(async (params: FsReadFileParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取文件");
    }

    return client.fsReadFile(params);
  }, []);

  const readFsMetadata = useCallback(async (params: FsGetMetadataParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取文件元数据");
    }

    return client.fsGetMetadata(params);
  }, []);

  const createDirectory = useCallback(async (params: FsCreateDirectoryParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法创建目录");
    }

    return client.fsCreateDirectory(params);
  }, []);

  const removePath = useCallback(async (params: FsRemoveParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法删除路径");
    }

    return client.fsRemove(params);
  }, []);

  const watchPath = useCallback(async (params: FsWatchParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法监听路径");
    }

    return client.fsWatch(params);
  }, []);

  const unwatchPath = useCallback(async (params: FsUnwatchParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法停止监听路径");
    }

    return client.fsUnwatch(params);
  }, []);

  const writeFsFile = useCallback(async (params: FsWriteFileParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法写入文件");
    }

    return client.fsWriteFile(params);
  }, []);

  const searchFiles = useCallback(async (params: FuzzyFileSearchParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法搜索文件");
    }

    return client.fuzzyFileSearch(params);
  }, []);

  const readAuthStatus = useCallback(async (params: GetAuthStatusParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 auth 状态");
    }

    const response = await client.getAuthStatus(params);
    setState((previous) => ({
      ...previous,
      authStatus: response,
      lastActionError: null,
    }));
    return response;
  }, []);

  const readConversationSummary = useCallback(async (params: GetConversationSummaryParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取会话摘要");
    }

    return client.getConversationSummary(params);
  }, []);

  const readGitDiffToRemote = useCallback(async (params: GitDiffToRemoteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 Git diff");
    }

    const response = await client.gitDiffToRemote(params);
    setState((previous) => ({
      ...previous,
      gitDiffToRemote: response,
      lastActionError: null,
    }));
    return response;
  }, []);

  const controlBot = useCallback(async (params: HcodeBotControlParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法控制 Bot");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeBotControl(params);
    const [botConfig, settings, secrets] = await Promise.all([
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
    ]);
    setState((previous) => ({
      ...previous,
      botConfig: botConfig.data ?? previous.botConfig,
      botStatus: response.status,
      errors: [botConfig, settings, secrets].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      secrets: secrets.data ?? previous.secrets,
    }));
    return response;
  }, []);

  const saveProviderConfig = useCallback(async (configToml: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 provider 配置");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeProviderConfigWrite({ configToml });
    const [
      providerConfig,
      providerDefaults,
      modelList,
      modelProviderCapabilities,
      secrets,
      settings,
      config,
    ] = await Promise.all([
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeProvider/defaults/list", client.hcodeProviderDefaultsList({ limit: 50 })),
      optionalRequest("model/list", client.modelList({ includeHidden: false, limit: 100 })),
      optionalRequest(
        "modelProvider/capabilities/read",
        client.modelProviderCapabilitiesRead({}),
      ),
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
      optionalRequest("config/read", client.configRead({ cwd: workspaceRoot, includeLayers: true })),
    ]);

    setState((previous) => ({
      ...previous,
      config: config.data ?? previous.config,
      errors: [
        providerConfig,
        providerDefaults,
        modelList,
        modelProviderCapabilities,
        secrets,
        settings,
        config,
      ].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      modelList: modelList.data ?? previous.modelList,
      modelProviderCapabilities: modelProviderCapabilities.data ?? previous.modelProviderCapabilities,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      providerDefaults: providerDefaults.data ?? previous.providerDefaults,
      secrets: secrets.data ?? previous.secrets,
    }));

    return response;
  }, []);

  const validateProviderConfig = useCallback(async (configToml: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法校验 provider 配置");
    }

    const response = await client.hcodeProviderConfigValidate({ configToml });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
    }));
    return response;
  }, []);

  const saveSecrets = useCallback(async (params: HcodeSecretsWriteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 HCode secrets");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeSecretsWrite(params);
    const [secrets, providerConfig, botConfig, settings] = await Promise.all([
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
    ]);

    setState((previous) => ({
      ...previous,
      botConfig: botConfig.data ?? previous.botConfig,
      errors: [secrets, providerConfig, botConfig, settings].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      secrets: secrets.data ?? previous.secrets,
    }));

    return response;
  }, []);

  const saveSecretValue = useCallback(async (params: HcodeSecretValueWriteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 HCode secret value");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeSecretValueWrite(params);
    const [secrets, providerConfig, botStatus, botConfig, settings] = await Promise.all([
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({})),
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
    ]);

    setState((previous) => ({
      ...previous,
      botConfig: botConfig.data ?? previous.botConfig,
      botStatus: botStatus.data ?? previous.botStatus,
      errors: [secrets, providerConfig, botStatus, botConfig, settings].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      secrets: secrets.data ?? previous.secrets,
    }));

    return response;
  }, []);

  const deleteSecretValue = useCallback(async (params: HcodeSecretValueDeleteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法删除 HCode secret value");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeSecretValueDelete(params);
    const [secrets, providerConfig, botStatus, botConfig, settings] = await Promise.all([
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({})),
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
    ]);

    setState((previous) => ({
      ...previous,
      botConfig: botConfig.data ?? previous.botConfig,
      botStatus: botStatus.data ?? previous.botStatus,
      errors: [secrets, providerConfig, botStatus, botConfig, settings].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      secrets: secrets.data ?? previous.secrets,
    }));

    return response;
  }, []);

  const readSecretValueStatus = useCallback(async (params: HcodeSecretValueStatusParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 HCode secret value 状态");
    }

    return client.hcodeSecretValueStatus(params);
  }, []);

  const recommendProvider = useCallback(async (params: HcodeProviderRecommendParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法推荐 provider");
    }

    return client.hcodeProviderRecommend(params);
  }, []);

  const analyzeProject = useCallback(async (params: HcodeProjectAnalyzeParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法分析项目");
    }

    return client.hcodeProjectAnalyze(params);
  }, []);

  const planMigration = useCallback(async (params: HcodeMigrationPlanParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法生成迁移规划");
    }

    return client.hcodeMigrationPlan(params);
  }, []);

  const generateMigration = useCallback(async (params: HcodeMigrationGenerateParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法生成迁移骨架");
    }

    return client.hcodeMigrationGenerate(params);
  }, []);

  const searchDocs = useCallback(async (params: HcodeDocsSearchParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法搜索 OpenHarmony docs");
    }

    return client.hcodeDocsSearch(params);
  }, []);

  const summarizeDiagnostics = useCallback(async (params: HcodeDiagnosticsSummarizeParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法汇总诊断");
    }

    return client.hcodeDiagnosticsSummarize(params);
  }, []);

  const detectHcodeTools = useCallback(async (params: HcodeToolsDetectParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法检测 HCode 工具链");
    }

    return client.hcodeToolsDetect(params);
  }, []);

  const buildHcodeToolCommand = useCallback(async (params: HcodeToolsBuildCommandParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法生成工具命令");
    }

    return client.hcodeToolsBuildCommand(params);
  }, []);

  const executeCommand = useCallback(async (params: CommandExecParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法执行命令");
    }

    try {
      const response = await client.commandExec(params);
      setState((previous) => ({
        ...previous,
        lastActionError: null,
      }));
      return response;
    } catch (error) {
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "命令执行失败",
      }));
      throw error;
    }
  }, []);

  const readPlugin = useCallback(async (params: PluginReadParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 plugin");
    }

    return client.pluginRead(params);
  }, []);

  const refreshPluginsAfterMarketplaceChange = useCallback(async (client: RuntimeClient) => {
    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [plugins, mcpServers, skills, apps, hooks] = await Promise.all([
      optionalRequest(
        "plugin/list",
        client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null }),
      ),
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest("app/list", client.appList({ forceRefetch: true, limit: 50, threadId })),
      optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
    ]);
    setState((previous) => ({
      ...previous,
      apps: apps.data ?? previous.apps,
      errors: [plugins, mcpServers, skills, apps, hooks].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hooks: hooks.data ?? previous.hooks,
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      plugins: plugins.data ?? previous.plugins,
      skills: skills.data ?? previous.skills,
    }));
  }, []);

  const addMarketplace = useCallback(async (params: MarketplaceAddParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法添加 marketplace");
    }

    const response = await client.marketplaceAdd(params);
    await refreshPluginsAfterMarketplaceChange(client);
    return response;
  }, [refreshPluginsAfterMarketplaceChange]);

  const removeMarketplace = useCallback(async (params: MarketplaceRemoveParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法移除 marketplace");
    }

    const response = await client.marketplaceRemove(params);
    await refreshPluginsAfterMarketplaceChange(client);
    return response;
  }, [refreshPluginsAfterMarketplaceChange]);

  const upgradeMarketplace = useCallback(async (params: MarketplaceUpgradeParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法升级 marketplace");
    }

    const response = await client.marketplaceUpgrade(params);
    await refreshPluginsAfterMarketplaceChange(client);
    return response;
  }, [refreshPluginsAfterMarketplaceChange]);

  const installPlugin = useCallback(async (params: PluginInstallParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法安装 plugin");
    }

    const response = await client.pluginInstall(params);
    await refreshPluginsAfterMarketplaceChange(client);

    return response;
  }, [refreshPluginsAfterMarketplaceChange]);

  const uninstallPlugin = useCallback(async (params: PluginUninstallParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法卸载 plugin");
    }

    const response = await client.pluginUninstall(params);
    await refreshPluginsAfterMarketplaceChange(client);

    return response;
  }, [refreshPluginsAfterMarketplaceChange]);

  const setSkillEnabled = useCallback(async (params: SkillsConfigWriteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 skill 配置");
    }

    const response = await client.skillsConfigWrite(params);
    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [skills, mcpServers, plugins, hooks] = await Promise.all([
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
      optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
    ]);

    setState((previous) => ({
      ...previous,
      errors: [skills, mcpServers, plugins, hooks].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hooks: hooks.data ?? previous.hooks,
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      plugins: plugins.data ?? previous.plugins,
      skills: skills.data ?? previous.skills,
    }));

    return response;
  }, []);

  const setSkillsExtraRoots = useCallback(async (params: SkillsExtraRootsSetParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 skill roots");
    }

    const response = await client.skillsExtraRootsSet(params);
    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [skills, mcpServers, plugins, hooks] = await Promise.all([
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
      optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
    ]);

    setState((previous) => ({
      ...previous,
      errors: [skills, mcpServers, plugins, hooks].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hooks: hooks.data ?? previous.hooks,
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      plugins: plugins.data ?? previous.plugins,
      skills: skills.data ?? previous.skills,
    }));

    return response;
  }, []);

  const reloadMcpServers = useCallback(async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新 MCP server");
    }

    const response = await client.mcpServerReload();
    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [mcpServers, skills, plugins, apps] = await Promise.all([
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
      optionalRequest("app/list", client.appList({ forceRefetch: true, limit: 50, threadId })),
    ]);

    setState((previous) => ({
      ...previous,
      apps: apps.data ?? previous.apps,
      errors: [mcpServers, skills, plugins, apps].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      plugins: plugins.data ?? previous.plugins,
      skills: skills.data ?? previous.skills,
    }));

    return response;
  }, []);

  const loginMcpServer = useCallback(async (params: McpServerOauthLoginParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法启动 MCP OAuth");
    }

    return client.mcpServerOauthLogin(params);
  }, []);

  const readMcpResource = useCallback(async (params: McpResourceReadParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 MCP resource");
    }

    return client.mcpServerResourceRead(params);
  }, []);

  const runMcpTool = useCallback(async (params: McpServerToolCallParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法调用 MCP tool");
    }

    return client.mcpServerToolCall(params);
  }, []);

  const reviewCurrentThread = useCallback(async (params: Omit<ReviewStartParams, "threadId">) => {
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
  }, []);

  const startThread = useCallback(async () => {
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
        threadList: addOrReplaceThreadListItem(previous.threadList, response.thread),
      }));
    } catch (error) {
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "新建线程失败",
      }));
    }
  }, []);

  const sendMessage = useCallback(async (text: string) => {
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
  }, []);

  const answerApproval = useCallback((id: string | number, decision: "accept" | "decline") => {
    const client = clientRef.current;
    const approval = state.pendingApprovals.find((item) => String(item.id) === String(id));
    if (!client || !approval) {
      return;
    }
    const requestId = approval.id;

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

    setState((previous) => ({
      ...previous,
      lastActionError: null,
      pendingApprovals: previous.pendingApprovals.filter((item) => String(item.id) !== String(id)),
    }));
  }, [state.pendingApprovals]);

  useEffect(() => {
    let disposed = false;
    let unsubscribe: () => void = () => undefined;
    let unsubscribeDesktopDeepLinks: () => void = () => undefined;
    let unsubscribeWorkspaceFiles: () => void = () => undefined;
    let close: () => void = () => undefined;

    unsubscribeDesktopDeepLinks = window.hcodeDesktop?.onDeepLink?.((links) => {
      const nextLinks = uniqueRecentDeepLinks(links);
      if (nextLinks.length === 0) {
        return;
      }

      pendingDesktopDeepLinksRef.current = uniqueRecentDeepLinks([
        ...pendingDesktopDeepLinksRef.current,
        ...nextLinks,
      ]);

      setState((previous) => ({
        ...previous,
        connection: {
          ...previous.connection,
          desktopRuntime: previous.connection.desktopRuntime
            ? {
                ...previous.connection.desktopRuntime,
                pendingDeepLinks: uniqueRecentDeepLinks([
                  ...previous.connection.desktopRuntime.pendingDeepLinks,
                  ...nextLinks,
                ]),
              }
            : previous.connection.desktopRuntime,
        },
      }));
    }) ?? (() => undefined);

    unsubscribeWorkspaceFiles = window.hcodeDesktop?.onOpenFile?.((paths) => {
      const nextPaths = uniqueRecentDeepLinks(paths);
      if (nextPaths.length === 0) {
        return;
      }

      pendingWorkspaceFilesRef.current = uniqueRecentDeepLinks([
        ...pendingWorkspaceFilesRef.current,
        ...nextPaths,
      ]);

      setState((previous) => ({
        ...previous,
        connection: {
          ...previous.connection,
          desktopRuntime: previous.connection.desktopRuntime
            ? {
                ...previous.connection.desktopRuntime,
                pendingWorkspaceFiles: uniqueRecentDeepLinks([
                  ...previous.connection.desktopRuntime.pendingWorkspaceFiles,
                  ...nextPaths,
                ]),
              }
            : previous.connection.desktopRuntime,
        },
      }));
    }) ?? (() => undefined);

    async function connect() {
      try {
        const desktopRuntimeSnapshot = await window.hcodeDesktop?.getRuntimeInfo().catch(() => null) ?? null;
        const desktopRuntime = desktopRuntimeSnapshot
          ? {
              ...desktopRuntimeSnapshot,
              pendingDeepLinks: uniqueRecentDeepLinks([
                ...desktopRuntimeSnapshot.pendingDeepLinks,
                ...pendingDesktopDeepLinksRef.current,
              ]),
              pendingWorkspaceFiles: uniqueRecentDeepLinks([
                ...desktopRuntimeSnapshot.pendingWorkspaceFiles,
                ...pendingWorkspaceFilesRef.current,
              ]),
            }
          : null;
        const url = await defaultAppServerWebSocketUrl();
        setState((previous) => ({
          ...previous,
          connection: {
            ...previous.connection,
            desktopRuntime,
            errorMessage: null,
            status: "connecting",
            url,
          },
        }));
        const transport = await createWebSocketTransportWithRetry(url);
        close = () => transport.close();
        const client = createRuntimeClient(transport);
        clientRef.current = client;
        const initialize = await client.initialize(
          {
            name: "hcode_desktop",
            title: desktopRuntime?.appName ? `${desktopRuntime.appName} Desktop` : "HCode Desktop",
            version: desktopRuntime?.appVersion ?? "unknown",
          },
          {
            experimentalApi: true,
            mcpServerOpenaiFormElicitation: false,
            optOutNotificationMethods: [
              "item/plan/delta",
              "command/exec/outputDelta",
            ],
            requestAttestation: false,
          },
        );
        client.initialized();

        if (disposed) {
          transport.close();
          return;
        }

        const workspaceRoot = resolveWorkspaceRoot(requestedWorkspaceRoot, desktopRuntime);
        workspaceRootRef.current = workspaceRoot;
        const workspaceRoots = workspaceRootsParam(workspaceRoot);

        setState((previous) => ({
          ...previous,
          connection: {
            ...previous.connection,
            codexHome: initialize.codexHome,
            desktopRuntime,
            errorMessage: null,
            platformOs: initialize.platformOs,
            status: "connected",
            userAgent: initialize.userAgent,
            workspaceRoot,
          },
          lastActionError: null,
        }));

        unsubscribe = client.subscribe((message) => {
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
            void client.accountRateLimitsRead().then((accountRateLimits) => {
              setState((previous) => ({
                ...previous,
                accountRateLimits,
                lastActionError: null,
              }));
            }).catch(() => undefined);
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
                  id,
                  itemId: params.itemId,
                  method: payload.method!,
                  payload: params,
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
                  id,
                  itemId: params.itemId,
                  method: payload.method!,
                  payload: params,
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
                  id,
                  itemId: params.itemId,
                  method: payload.method!,
                  payload: params,
                  threadId: params.threadId,
                  title: "权限审批",
                  turnId: params.turnId,
                },
              ],
            }));
          }
        });

        const [threadList, config] = await Promise.all([
          client.threadList({ cwd: workspaceRoot, limit: 20 }),
          client.configRead({ cwd: workspaceRoot, includeLayers: true }),
        ]);

        const [
          mcpServers,
          modelList,
          modelProviderCapabilities,
          apps,
          skills,
          plugins,
          providerConfig,
          providerDefaults,
          docsSummary,
          secrets,
          botStatus,
          botConfig,
          hcodeSettings,
          permissionProfiles,
          configRequirements,
          hooks,
          account,
          accountUsage,
          accountRateLimits,
          authStatus,
          gitDiffToRemote,
          externalAgentConfigImportHistories,
          windowsSandboxReadiness,
          experimentalFeatures,
        ] =
          await Promise.all([
            optionalRequest(
              "mcpServerStatus/list",
              client.mcpServerStatusList({ detail: "full", limit: 50, threadId: null }),
            ),
            optionalRequest("model/list", client.modelList({ includeHidden: false, limit: 100 })),
            optionalRequest("modelProvider/capabilities/read", client.modelProviderCapabilitiesRead({})),
            optionalRequest("app/list", client.appList({ forceRefetch: false, limit: 50, threadId: null })),
            optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
            optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
            optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
            optionalRequest("hcodeProvider/defaults/list", client.hcodeProviderDefaultsList({ limit: 50 })),
            optionalRequest(
              "hcodeDocs/index/summary",
              client.hcodeDocsIndexSummary({ indexJson: defaultDocsIndex }),
            ),
            optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
            optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({})),
            optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
            workspaceRoot
              ? optionalRequest(
                  "hcodeSettings/read",
                  client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
                )
              : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
            optionalRequest("permissionProfile/list", client.permissionProfileList({ cursor: null, cwd: workspaceRoot, limit: 100 })),
            optionalRequest("configRequirements/read", client.configRequirementsRead()),
            optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
            optionalRequest("account/read", client.accountRead({ refreshToken: false })),
            optionalRequest("account/usage/read", client.accountUsageRead()),
            optionalRequest("account/rateLimits/read", client.accountRateLimitsRead()),
            optionalRequest("getAuthStatus", client.getAuthStatus({ includeToken: false, refreshToken: false })),
            workspaceRoot
              ? optionalRequest("gitDiffToRemote", client.gitDiffToRemote({ cwd: workspaceRoot }))
              : unavailableOptionalRequest("gitDiffToRemote", "未选择工作区，无法读取 Git diff"),
            optionalRequest("externalAgentConfig/import/readHistories", client.externalAgentConfigImportReadHistories()),
            optionalRequest("windowsSandbox/readiness", client.windowsSandboxReadiness()),
            optionalRequest(
              "experimentalFeature/list",
              client.experimentalFeatureList({ cursor: null, limit: 100, threadId: null }),
            ),
          ]);

        let errors = [
          mcpServers,
          modelList,
          modelProviderCapabilities,
          apps,
          skills,
          plugins,
          providerConfig,
          providerDefaults,
          docsSummary,
          secrets,
          botStatus,
          botConfig,
          hcodeSettings,
          permissionProfiles,
          configRequirements,
          hooks,
          account,
          accountUsage,
          accountRateLimits,
          authStatus,
          gitDiffToRemote,
          externalAgentConfigImportHistories,
          windowsSandboxReadiness,
          experimentalFeatures,
        ]
          .filter((entry) => entry.error)
          .reduce<Record<string, string>>((accumulator, entry) => {
            accumulator[entry.label] = entry.error!;
            return accumulator;
          }, {});

        const firstThreadId = threadList.data[0]?.id ?? null;
        const threadRead = firstThreadId
          ? await client.threadRead({ includeTurns: true, threadId: firstThreadId })
          : null;
        const threadExtras = firstThreadId ? await loadThreadExtras(client, firstThreadId) : null;
        if (threadExtras) {
          errors = [
            threadExtras.threadGoal,
            threadExtras.experimentalFeatures,
          ].reduce(mergeOptionalRequestError, errors);
        }
        const selectedThread = threadRead ? mapThreadToThreadState(threadRead.thread) : null;

        if (!disposed) {
          setState((previous) => ({
            ...previous,
            account: account.data,
            accountRateLimits: accountRateLimits.data,
            accountUsage: accountUsage.data,
            authStatus: authStatus.data,
            apps: apps.data,
            config,
            configRequirements: configRequirements.data,
            docsSummary: docsSummary.data,
            errors,
            experimentalFeatures: threadExtras?.experimentalFeatures.data ?? experimentalFeatures.data,
            externalAgentConfigImportHistories: externalAgentConfigImportHistories.data,
            gitDiffToRemote: gitDiffToRemote.data,
            botConfig: botConfig.data,
            botStatus: botStatus.data,
            hcodeSettings: hcodeSettings.data,
            hooks: hooks.data,
            mcpServers: mcpServers.data,
            modelList: modelList.data,
            modelProviderCapabilities: modelProviderCapabilities.data,
            permissionProfiles: permissionProfiles.data,
            plugins: plugins.data,
            providerConfig: providerConfig.data,
            providerDefaults: providerDefaults.data,
            secrets: secrets.data,
            selectedThread,
            selectedThreadGoal: threadExtras?.threadGoal.data?.goal ?? null,
            selectedThreadId: firstThreadId,
            skills: skills.data,
            threadList,
            threadRead,
            windowsSandboxReadiness: windowsSandboxReadiness.data,
          }));
        }
      } catch (error) {
        if (!disposed) {
          setState((previous) => ({
            ...previous,
            connection: {
              ...previous.connection,
              errorMessage: error instanceof Error ? error.message : "Unknown app-server error",
              status: "error",
            },
          }));
        }
      }
    }

    void connect();

    return () => {
      disposed = true;
      clientRef.current = null;
      unsubscribeDesktopDeepLinks();
      unsubscribeWorkspaceFiles();
      unsubscribe();
      close();
    };
  }, [cwd, reloadKey]);

  return {
    ...state,
    addMarketplace,
    analyzeProject,
    answerApproval,
    archiveSelectedThread,
    buildHcodeToolCommand,
    clearSelectedThreadGoal,
    compactSelectedThread,
    controlBot,
    copyPath,
    createDirectory,
    detectExternalAgentConfig,
    deleteSelectedThread,
    deleteSecretValue,
    detectHcodeTools,
    executeCommand,
    forkSelectedThread,
    generateMigration,
    importExternalAgentConfig,
    installPlugin,
    loginMcpServer,
    listThreads,
    loadMoreThreads,
    planMigration,
    readAuthStatus,
    readConversationSummary,
    readExternalAgentImportHistories,
    readFsDirectory,
    readFsFile,
    readFsMetadata,
    readGitDiffToRemote,
    readMcpResource,
    readPlugin,
    removePath,
    removeMarketplace,
    readSecretValueStatus,
    recommendProvider,
    refresh,
    refreshAccountState,
    refreshCapabilityState,
    reloadMcpServers,
    reviewCurrentThread,
    runSelectedThreadShellCommand,
    runMcpTool,
    saveBotConfig,
    validateProviderConfig,
    saveProviderConfig,
    saveSecretValue,
    saveSecrets,
    searchDocs,
    searchFiles,
    selectThread,
    sendMessage,
    setExperimentalFeatureEnablement,
    setSkillEnabled,
    setSkillsExtraRoots,
    setSelectedThreadGoal,
    setSelectedThreadName,
    startThread,
    startWindowsSandboxSetup,
    summarizeDiagnostics,
    interruptSelectedTurn,
    unwatchPath,
    resumeSelectedThread,
    uninstallPlugin,
    upgradeMarketplace,
    watchPath,
    writeConfigValue,
    writeFsFile,
  };
}
