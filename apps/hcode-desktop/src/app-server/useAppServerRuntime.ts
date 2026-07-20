import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CommandExecOutputDeltaNotification } from "../generated/app-server/v2/CommandExecOutputDeltaNotification";
import type { AppServerRuntimeController, AppServerRuntimeState } from "./runtimeTypes";
import { parseHCodeDeepLink } from "./deepLinks";
import { mapThreadToThreadState } from "./runtimeMapping";
import { createRuntimeClient } from "./runtimeClient";
import { createCapabilityRuntime } from "./runtime/capabilityRuntime";
import { createHcodeRuntime } from "./runtime/hcodeRuntime";
import { createNotificationRuntime } from "./runtime/notificationRuntime";
import type { RuntimeContext } from "./runtime/runtimeContext";
import { createThreadRuntime } from "./runtime/threadRuntime";
import { createWebSocketTransportWithRetry, defaultAppServerWebSocketUrl } from "./webSocketTransport";
import { effectiveSkillRoots, readUserSkillRoots } from "./hcodeSkillRoots";
import { loadDocsIndexJson } from "./docsIndexStore";

type RuntimeClient = ReturnType<typeof createRuntimeClient>;

function readLocalStorage(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeLocalStorage(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Runtime state remains authoritative. */ }
}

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
  const commandOutputHandlersRef = useRef(new Map<string, (notification: CommandExecOutputDeltaNotification) => void>());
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

  useEffect(() => {
    if (state.selectedThreadId) writeLocalStorage("hcode:runtime:selected-thread", state.selectedThreadId);
  }, [state.selectedThreadId]);

  useEffect(() => {
    const thread = state.selectedThread;
    if (!thread) return;
    const key = `hcode:runtime:plan-history:${thread.threadId}`;
    const history = thread.planHistory ?? [];
    if (history.length > 0) {
      writeLocalStorage(key, JSON.stringify(history.slice(-20)));
      return;
    }
    try {
      const saved = JSON.parse(readLocalStorage(key) ?? "[]") as typeof history;
      if (saved.length === 0) return;
      setState((previous) => previous.selectedThread?.threadId === thread.threadId
        ? { ...previous, selectedThread: { ...previous.selectedThread, planHistory: saved.slice(-20) } }
        : previous);
    } catch {
      localStorage.removeItem(key);
    }
  }, [state.selectedThread?.threadId, state.selectedThread?.planHistory]);

  const runtimeContext = useMemo<RuntimeContext>(() => ({
    client: null,
    clientRef,
    commandOutputHandlersRef,
    getState: () => stateRef.current ?? state,
    reportError: (_scope, error) => setState((previous) => ({
      ...previous,
      lastActionError: error instanceof Error ? error.message : "HCode runtime 操作失败",
    })),
    stateRef,
    updateState: setState,
    workspaceRootRef,
  }), []);
  const threadRuntime = useMemo(() => createThreadRuntime(runtimeContext), [runtimeContext]);
  const capabilityRuntime = useMemo(() => createCapabilityRuntime(runtimeContext), [runtimeContext]);
  const hcodeRuntime = useMemo(() => createHcodeRuntime(runtimeContext), [runtimeContext]);

  const desktopDeepLinkSignature = state.connection.desktopRuntime?.pendingDeepLinks.join("\\n") ?? "";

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
    void threadRuntime.selectThread(threadId);
  }, [desktopDeepLinkSignature, state.connection.status, threadRuntime]);

  const refresh = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  useEffect(() => {
    let disposed = false;
    let unsubscribe: () => void = () => undefined;
    let unsubscribeDesktopDeepLinks: () => void = () => undefined;
    let unsubscribeWorkspaceFiles: () => void = () => undefined;
    let close: () => void = () => undefined;
    let reconnectTimer: number | undefined;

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
        const transport = await createWebSocketTransportWithRetry(url, {
          onDisconnect(reason) {
            if (disposed || reconnectTimer !== undefined) return;
            setState((previous) => ({
              ...previous,
              connection: { ...previous.connection, errorMessage: `${reason}；正在恢复任务事件…`, status: "connecting" },
            }));
            reconnectTimer = window.setTimeout(() => setReloadKey((value) => value + 1), 900);
          },
        });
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
            mcpServerOpenaiFormElicitation: true,
            optOutNotificationMethods: [],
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
        const skillRoots = effectiveSkillRoots(
          desktopRuntime?.hcodeSkillsRoot,
          readUserSkillRoots(),
        );
        const skillRootsRegistration = skillRoots.length
          ? await optionalRequest(
              "skills/extraRoots/set",
              client.skillsExtraRootsSet({ extraRoots: skillRoots }),
            )
          : null;
        const docsIndexJson = await loadDocsIndexJson((path) => client.fsReadFile({ path }));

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

        const notificationRuntime = createNotificationRuntime({
          client,
          clientRef,
          commandOutputHandlersRef,
          getState: () => stateRef.current ?? state,
          reportError: (_scope, error) => setState((previous) => ({
            ...previous,
            lastActionError: error instanceof Error ? error.message : "处理 app-server 通知失败",
          })),
          stateRef,
          updateState: setState,
          workspaceRootRef,
        });
        unsubscribe = client.subscribe((message) => notificationRuntime.handle(message));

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
          accountRateLimits,
          accountUsage,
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
            docsIndexJson
              ? optionalRequest(
                  "hcodeDocs/index/summary",
                  client.hcodeDocsIndexSummary({ indexJson: docsIndexJson }),
                )
              : unavailableOptionalRequest(
                  "hcodeDocs/index/summary",
                  "尚未导入 OpenHarmony docs index",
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
            optionalRequest("account/rateLimits/read", client.accountRateLimitsRead()),
            optionalRequest("account/usage/read", client.accountUsageRead()),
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
          accountRateLimits,
          accountUsage,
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
        if (skillRootsRegistration) {
          errors = mergeOptionalRequestError(errors, skillRootsRegistration);
        }

        const preferredThreadId = stateRef.current?.selectedThreadId ?? readLocalStorage("hcode:runtime:selected-thread");
        const orderedThreads = preferredThreadId
          ? [
              ...threadList.data.filter((thread) => thread.id === preferredThreadId),
              ...threadList.data.filter((thread) => thread.id !== preferredThreadId),
            ]
          : threadList.data;
        const unavailableThreadIds = new Set<string>();
        let threadRead: Awaited<ReturnType<typeof client.threadRead>> | null = null;
        for (const candidate of orderedThreads) {
          try {
            threadRead = await client.threadRead({ includeTurns: true, threadId: candidate.id });
            break;
          } catch (threadError) {
            if (!(threadError instanceof Error) || !/thread\s+not\s+found/i.test(threadError.message)) throw threadError;
            unavailableThreadIds.add(candidate.id);
          }
        }
        const recoveredThreadList = unavailableThreadIds.size
          ? { ...threadList, data: threadList.data.filter((thread) => !unavailableThreadIds.has(thread.id)) }
          : threadList;
        const recoveredThreadId = threadRead?.thread.id ?? null;
        const threadExtras = recoveredThreadId ? await loadThreadExtras(client, recoveredThreadId) : null;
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
            pendingApprovals: [],
            selectedThread,
            selectedThreadGoal: threadExtras?.threadGoal.data?.goal ?? null,
            selectedThreadId: recoveredThreadId,
            skills: skills.data,
            threadList: recoveredThreadList,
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
      commandOutputHandlersRef.current.clear();
      unsubscribeDesktopDeepLinks();
      unsubscribeWorkspaceFiles();
      unsubscribe();
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      close();
    };
  }, [cwd, reloadKey]);

  return {
    ...state,
    refresh,
    ...threadRuntime,
    ...capabilityRuntime,
    ...hcodeRuntime,
  };
}
