import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentMessageDeltaNotification } from "../generated/app-server/v2/AgentMessageDeltaNotification";
import type { CommandExecutionOutputDeltaNotification } from "../generated/app-server/v2/CommandExecutionOutputDeltaNotification";
import type { CommandExecutionRequestApprovalParams } from "../generated/app-server/v2/CommandExecutionRequestApprovalParams";
import type { FileChangeRequestApprovalParams } from "../generated/app-server/v2/FileChangeRequestApprovalParams";
import type { HcodeDiagnosticsSummarizeParams } from "../generated/app-server/v2/HcodeDiagnosticsSummarizeParams";
import type { HcodeDocsSearchParams } from "../generated/app-server/v2/HcodeDocsSearchParams";
import type { HcodeMigrationPlanParams } from "../generated/app-server/v2/HcodeMigrationPlanParams";
import type { HcodeProjectAnalyzeParams } from "../generated/app-server/v2/HcodeProjectAnalyzeParams";
import type { ItemCompletedNotification } from "../generated/app-server/v2/ItemCompletedNotification";
import type { ItemStartedNotification } from "../generated/app-server/v2/ItemStartedNotification";
import type { PermissionsRequestApprovalParams } from "../generated/app-server/v2/PermissionsRequestApprovalParams";
import type { ServerRequestResolvedNotification } from "../generated/app-server/v2/ServerRequestResolvedNotification";
import type { ThreadNameUpdatedNotification } from "../generated/app-server/v2/ThreadNameUpdatedNotification";
import type { ThreadSettingsUpdatedNotification } from "../generated/app-server/v2/ThreadSettingsUpdatedNotification";
import type { ThreadStartedNotification } from "../generated/app-server/v2/ThreadStartedNotification";
import type { ThreadStatusChangedNotification } from "../generated/app-server/v2/ThreadStatusChangedNotification";
import type { ThreadTokenUsageUpdatedNotification } from "../generated/app-server/v2/ThreadTokenUsageUpdatedNotification";
import type { TurnCompletedNotification } from "../generated/app-server/v2/TurnCompletedNotification";
import type { TurnStartedNotification } from "../generated/app-server/v2/TurnStartedNotification";
import type { AppServerRuntimeController, AppServerRuntimeState } from "./runtimeTypes";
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

export function useAppServerRuntime(cwd = "D:/Hcode"): AppServerRuntimeController {
  const clientRef = useRef<ReturnType<typeof createRuntimeClient> | null>(null);
  const stateRef = useRef<AppServerRuntimeState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<AppServerRuntimeState>({
    config: null,
    connection: {
      codexHome: null,
      errorMessage: null,
      platformOs: null,
      status: "connecting",
      url: "resolving",
      userAgent: null,
    },
    docsSummary: null,
    errors: {},
    botConfig: null,
    hcodeSettings: null,
    lastActionError: null,
    mcpServers: null,
    pendingApprovals: [],
    plugins: null,
    providerConfig: null,
    providerDefaults: null,
    secrets: null,
    selectedThread: null,
    selectedThreadId: null,
    skills: null,
    threadList: null,
    threadRead: null,
  });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const selectThread = useCallback(async (threadId: string) => {
    const client = clientRef.current;
    if (!client) {
      return;
    }

    try {
      const threadRead = await client.threadRead({ includeTurns: true, threadId });
      const selectedThread = mapThreadToThreadState(threadRead.thread);
      setState((previous) => ({
        ...previous,
        lastActionError: null,
        selectedThread,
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

  const refresh = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  const saveBotConfig = useCallback(async (configToml: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 Bot 配置");
    }

    const response = await client.hcodeBotConfigWrite({ configToml });
    const botConfig = await client.hcodeBotConfigRead({});
    const settings = await optionalRequest(
      "hcodeSettings/read",
      client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot: cwd }),
    );

    setState((previous) => ({
      ...previous,
      botConfig,
      errors: settings.error
        ? { ...previous.errors, [settings.label]: settings.error }
        : Object.fromEntries(
            Object.entries(previous.errors).filter(([key]) => key !== settings.label),
          ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
    }));

    return response;
  }, [cwd]);

  const saveProviderConfig = useCallback(async (configToml: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 provider 配置");
    }

    const response = await client.hcodeProviderConfigWrite({ configToml });
    const providerConfig = await client.hcodeProviderConfigRead({});
    const settings = await optionalRequest(
      "hcodeSettings/read",
      client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot: cwd }),
    );

    setState((previous) => ({
      ...previous,
      errors: settings.error
        ? { ...previous.errors, [settings.label]: settings.error }
        : Object.fromEntries(
            Object.entries(previous.errors).filter(([key]) => key !== settings.label),
          ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      providerConfig,
    }));

    return response;
  }, [cwd]);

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

  const startThread = useCallback(async () => {
    const client = clientRef.current;
    if (!client) {
      return;
    }

    try {
      const currentState = stateRef.current;
      const response = await client.threadStart(
        createThreadStartParams(cwd, currentState?.config?.config.model_provider),
      );
      const selectedThread = mapThreadToThreadState(response.thread);
      setState((previous) => ({
        ...previous,
        lastActionError: null,
        selectedThread,
        selectedThreadId: response.thread.id,
        threadList: addOrReplaceThreadListItem(previous.threadList, response.thread),
      }));
    } catch (error) {
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "新建线程失败",
      }));
    }
  }, [cwd]);

  const sendMessage = useCallback(async (text: string) => {
    const client = clientRef.current;
    if (!client || !text.trim()) {
      return;
    }

    const trimmed = text.trim();
    const clientUserMessageId = createClientUserMessageId();
    const currentState = stateRef.current;
    let threadId = currentState?.selectedThreadId ?? null;
    let activeTurnId = currentState?.selectedThread?.activeTurnId ?? null;
    if (!threadId) {
      const started = await client.threadStart(
        createThreadStartParams(cwd, currentState?.config?.config.model_provider),
      );
      threadId = started.thread.id;
      const selectedThread = mapThreadToThreadState(started.thread);
      activeTurnId = selectedThread.activeTurnId ?? null;
      setState((previous) => ({
        ...previous,
        selectedThread,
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
  }, [cwd]);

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
    let close: () => void = () => undefined;

    async function connect() {
      try {
        const url = await defaultAppServerWebSocketUrl();
        setState((previous) => ({
          ...previous,
          connection: {
            ...previous.connection,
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
          { name: "hcode_desktop", title: "HCode Desktop", version: "0.0.0" },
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

        setState((previous) => ({
          ...previous,
          connection: {
            ...previous.connection,
            codexHome: initialize.codexHome,
            errorMessage: null,
            platformOs: initialize.platformOs,
            status: "connected",
            userAgent: initialize.userAgent,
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
          client.threadList({ cwd, limit: 20 }),
          client.configRead({ cwd, includeLayers: true }),
        ]);

        const [
          mcpServers,
          skills,
          plugins,
          providerConfig,
          providerDefaults,
          docsSummary,
          secrets,
          botConfig,
          hcodeSettings,
        ] =
          await Promise.all([
            optionalRequest(
              "mcpServerStatus/list",
              client.mcpServerStatusList({ detail: "full", limit: 50, threadId: null }),
            ),
            optionalRequest("skills/list", client.skillsList({ cwds: [cwd], forceReload: true })),
            optionalRequest("plugin/list", client.pluginList({ cwds: [cwd], marketplaceKinds: null })),
            optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
            optionalRequest("hcodeProvider/defaults/list", client.hcodeProviderDefaultsList({ limit: 50 })),
            optionalRequest(
              "hcodeDocs/index/summary",
              client.hcodeDocsIndexSummary({ indexJson: defaultDocsIndex }),
            ),
            optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
            optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
            optionalRequest(
              "hcodeSettings/read",
              client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot: cwd }),
            ),
          ]);

        const errors = [
          mcpServers,
          skills,
          plugins,
          providerConfig,
          providerDefaults,
          docsSummary,
          secrets,
          botConfig,
          hcodeSettings,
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
        const selectedThread = threadRead ? mapThreadToThreadState(threadRead.thread) : null;

        if (!disposed) {
          setState((previous) => ({
            ...previous,
            config,
            docsSummary: docsSummary.data,
            errors,
            botConfig: botConfig.data,
            hcodeSettings: hcodeSettings.data,
            mcpServers: mcpServers.data,
            plugins: plugins.data,
            providerConfig: providerConfig.data,
            providerDefaults: providerDefaults.data,
            secrets: secrets.data,
            selectedThread,
            selectedThreadId: firstThreadId,
            skills: skills.data,
            threadList,
            threadRead,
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
      unsubscribe();
      close();
    };
  }, [cwd, reloadKey]);

  return {
    ...state,
    analyzeProject,
    answerApproval,
    planMigration,
    refresh,
    saveBotConfig,
    saveProviderConfig,
    searchDocs,
    selectThread,
    sendMessage,
    startThread,
    summarizeDiagnostics,
  };
}
