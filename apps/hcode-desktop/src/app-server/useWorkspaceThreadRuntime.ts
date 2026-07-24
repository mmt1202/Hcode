import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Thread } from "../generated/app-server/v2/Thread";
import type { ThreadListParams } from "../generated/app-server/v2/ThreadListParams";
import type { ThreadListResponse } from "../generated/app-server/v2/ThreadListResponse";
import { createRuntimeClient } from "./runtimeClient";
import type { AppServerRuntimeController, RuntimeMessageAttachment } from "./runtimeTypes";
import { createWebSocketTransportWithRetry } from "./webSocketTransport";

const SELECTED_THREAD_STORAGE_KEY = "hcode:runtime:selected-thread";
export const TEMPORARY_THREAD_TITLE = "新对话";
const THREAD_PAGE_SIZE = 100;
const MAX_THREAD_PAGES = 200;

type RuntimeClient = ReturnType<typeof createRuntimeClient>;
type OpenWorkspace = (cwd: string | null, view?: string) => void;

export function normalizeWorkspacePath(value: string | null | undefined) {
  if (!value) return "";
  const normalized = value.trim().replace(/\\/g, "/").replace(/\/+$/, "");
  return /^[a-z]:\//i.test(normalized) ? normalized.toLowerCase() : normalized;
}

function threadRecency(thread: Thread) {
  return thread.recencyAt ?? thread.updatedAt;
}

export function mergeThreadCollections(...collections: Array<readonly Thread[] | null | undefined>): Thread[] {
  const threads = new Map<string, Thread>();
  for (const collection of collections) {
    for (const thread of collection ?? []) {
      const current = threads.get(thread.id);
      if (!current || threadRecency(thread) >= threadRecency(current)) threads.set(thread.id, thread);
    }
  }
  return [...threads.values()].sort((left, right) => threadRecency(right) - threadRecency(left));
}

export function mergeThreadListResponses(
  indexed: ThreadListResponse | null,
  runtime: ThreadListResponse | null,
  selectedThread: Thread | null,
): ThreadListResponse | null {
  if (!indexed && !runtime && !selectedThread) return null;
  return {
    backwardsCursor: null,
    data: mergeThreadCollections(indexed?.data, runtime?.data, selectedThread ? [selectedThread] : null),
    nextCursor: null,
  };
}

function titleSource(text: string) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines[0]?.startsWith("[HCode 目标模式]")) {
    const objective = lines.find((line) => line.startsWith("持续目标："));
    if (objective) return objective.slice("持续目标：".length).trim();
  }
  if (lines[0]?.startsWith("[HCode 计划模式]")) return lines.at(-1) ?? "";
  return text.replace(/\s+/g, " ").trim();
}

export function deriveAutomaticThreadTitle(text: string, hasAttachments = false) {
  const normalized = titleSource(text).replace(/\s+/g, " ").trim();
  if (!normalized) return hasAttachments ? "附件任务" : TEMPORARY_THREAD_TITLE;
  return normalized.length > 36 ? `${normalized.slice(0, 36)}…` : normalized;
}

function readSelectedThreadId() {
  try {
    return window.localStorage.getItem(SELECTED_THREAD_STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeSelectedThreadId(threadId: string) {
  try {
    window.localStorage.setItem(SELECTED_THREAD_STORAGE_KEY, threadId);
  } catch {
    // Runtime state remains authoritative when local storage is unavailable.
  }
}

function clearSelectedThreadId() {
  try {
    window.localStorage.removeItem(SELECTED_THREAD_STORAGE_KEY);
  } catch {
    // Runtime state remains authoritative when local storage is unavailable.
  }
}

function isMissingThreadError(error: unknown) {
  return error instanceof Error && /thread\s+not\s+found/i.test(error.message);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function delay(milliseconds: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));
}

async function waitUntil(predicate: () => boolean, timeoutMs = 15_000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (predicate()) return;
    await delay(40);
  }
  throw new Error("会话状态同步超时，请重试");
}

export async function fetchCompleteThreadList(
  client: Pick<RuntimeClient, "threadList">,
  params: Omit<ThreadListParams, "cwd"> = {},
): Promise<ThreadListResponse> {
  const collected: Thread[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | null = null;

  for (let page = 0; page < MAX_THREAD_PAGES; page += 1) {
    const response = await client.threadList({
      ...params,
      cursor,
      cwd: null,
      limit: Math.max(THREAD_PAGE_SIZE, params.limit ?? 0),
      sortDirection: params.sortDirection ?? "desc",
      sortKey: params.sortKey ?? "recency_at",
    });
    collected.push(...response.data);
    if (!response.nextCursor || seenCursors.has(response.nextCursor)) break;
    seenCursors.add(response.nextCursor);
    cursor = response.nextCursor;
  }

  const data = mergeThreadCollections(collected);
  if (params.sortDirection === "asc") data.reverse();
  return { backwardsCursor: null, data, nextCursor: null };
}

export function useWorkspaceThreadRuntime(
  rawRuntime: AppServerRuntimeController,
  options: {
    activeWorkspace: string | null;
    onOpenWorkspace: OpenWorkspace;
  },
): AppServerRuntimeController {
  const rawRuntimeRef = useRef(rawRuntime);
  const activeWorkspaceRef = useRef(options.activeWorkspace);
  const onOpenWorkspaceRef = useRef(options.onOpenWorkspace);
  rawRuntimeRef.current = rawRuntime;
  activeWorkspaceRef.current = options.activeWorkspace;
  onOpenWorkspaceRef.current = options.onOpenWorkspace;

  const desiredThreadIdRef = useRef<string | null>(readSelectedThreadId());
  const restorePendingRef = useRef(true);
  const restoringThreadRef = useRef(false);
  const createThreadPromiseRef = useRef<Promise<string> | null>(null);
  const indexClientRef = useRef<RuntimeClient | null>(null);
  const indexClientUrlRef = useRef<string | null>(null);
  const indexClientPromiseRef = useRef<Promise<RuntimeClient> | null>(null);
  const indexTransportCloseRef = useRef<(() => void) | null>(null);
  const refreshPromiseRef = useRef<Promise<ThreadListResponse> | null>(null);
  const indexedThreadListRef = useRef<ThreadListResponse | null>(null);
  const [indexedThreadList, setIndexedThreadList] = useState<ThreadListResponse | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  indexedThreadListRef.current = indexedThreadList;

  const commitIndexedList = useCallback((list: ThreadListResponse) => {
    indexedThreadListRef.current = list;
    setIndexedThreadList(list);
  }, []);

  const resetIndexClient = useCallback(() => {
    const close = indexTransportCloseRef.current;
    indexTransportCloseRef.current = null;
    indexClientRef.current = null;
    indexClientUrlRef.current = null;
    indexClientPromiseRef.current = null;
    refreshPromiseRef.current = null;
    close?.();
  }, []);

  const getIndexClient = useCallback(async () => {
    const snapshot = rawRuntimeRef.current;
    const url = snapshot.connection.url;
    if (snapshot.connection.status !== "connected" || !/^wss?:\/\//i.test(url)) {
      throw new Error("app-server 未连接，无法管理会话");
    }
    if (indexClientRef.current && indexClientUrlRef.current === url) return indexClientRef.current;
    if (indexClientPromiseRef.current && indexClientUrlRef.current === url) return indexClientPromiseRef.current;

    resetIndexClient();
    indexClientUrlRef.current = url;
    const connection = (async () => {
      const transport = await createWebSocketTransportWithRetry(url, {
        attempts: 5,
        delayMs: 180,
        onDisconnect(reason) {
          if (indexClientUrlRef.current !== url) return;
          indexTransportCloseRef.current = null;
          indexClientRef.current = null;
          indexClientPromiseRef.current = null;
          refreshPromiseRef.current = null;
          setIndexError(`会话索引连接已断开：${reason}`);
        },
      });
      const client = createRuntimeClient(transport);
      await client.initialize(
        {
          name: "hcode_desktop_thread_index",
          title: "HCode Desktop Thread Index",
          version: snapshot.connection.desktopRuntime?.appVersion ?? "unknown",
        },
        {
          experimentalApi: true,
          mcpServerOpenaiFormElicitation: true,
          optOutNotificationMethods: [],
          requestAttestation: false,
        },
      );
      client.initialized();
      if (indexClientUrlRef.current !== url) {
        transport.close();
        throw new Error("app-server 连接已切换");
      }
      indexTransportCloseRef.current = () => transport.close();
      indexClientRef.current = client;
      return client;
    })();
    indexClientPromiseRef.current = connection;
    try {
      return await connection;
    } finally {
      if (indexClientPromiseRef.current === connection) indexClientPromiseRef.current = null;
    }
  }, [resetIndexClient]);

  const refreshAllThreads = useCallback(async () => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;
    const refresh = (async () => {
      try {
        const client = await getIndexClient();
        const response = await fetchCompleteThreadList(client, { archived: false });
        const selected = rawRuntimeRef.current.threadRead?.thread ?? null;
        const merged: ThreadListResponse = {
          backwardsCursor: null,
          data: mergeThreadCollections(response.data, rawRuntimeRef.current.threadList?.data, selected ? [selected] : null),
          nextCursor: null,
        };
        commitIndexedList(merged);
        setIndexError(null);
        return merged;
      } catch (error) {
        setIndexError(errorMessage(error, "读取全局会话列表失败"));
        throw error;
      }
    })();
    refreshPromiseRef.current = refresh;
    try {
      return await refresh;
    } finally {
      if (refreshPromiseRef.current === refresh) refreshPromiseRef.current = null;
    }
  }, [commitIndexedList, getIndexClient]);

  const findIndexedThread = useCallback((threadId: string) => {
    return mergeThreadCollections(
      indexedThreadListRef.current?.data,
      rawRuntimeRef.current.threadList?.data,
      rawRuntimeRef.current.threadRead?.thread ? [rawRuntimeRef.current.threadRead.thread] : null,
    ).find((thread) => thread.id === threadId) ?? null;
  }, []);

  const activateThread = useCallback(async (threadId: string, cwd?: string | null) => {
    desiredThreadIdRef.current = threadId;
    storeSelectedThreadId(threadId);
    const targetCwd = cwd?.trim() || findIndexedThread(threadId)?.cwd || null;
    const currentRoot = rawRuntimeRef.current.connection.workspaceRoot;
    if (targetCwd && normalizeWorkspacePath(targetCwd) !== normalizeWorkspacePath(currentRoot)) {
      onOpenWorkspaceRef.current(targetCwd, "transcript");
      await waitUntil(() => {
        const runtime = rawRuntimeRef.current;
        return runtime.connection.status === "connected"
          && normalizeWorkspacePath(runtime.connection.workspaceRoot) === normalizeWorkspacePath(targetCwd);
      });
    }

    await rawRuntimeRef.current.selectThread(threadId);
    await waitUntil(() => rawRuntimeRef.current.selectedThreadId === threadId);
  }, [findIndexedThread]);

  const createThreadInWorkspace = useCallback(async (requestedCwd?: string | null) => {
    if (createThreadPromiseRef.current) return createThreadPromiseRef.current;
    const creation = (async () => {
      const snapshot = rawRuntimeRef.current;
      const cwd = requestedCwd?.trim()
        || activeWorkspaceRef.current?.trim()
        || snapshot.selectedThread?.cwd?.trim()
        || snapshot.connection.workspaceRoot?.trim()
        || snapshot.hcodeSettings?.toolchainWorkspaceRoot?.trim();
      if (!cwd) throw new Error("请先打开一个项目，再新建会话");

      const client = await getIndexClient();
      const configuredProvider = snapshot.config?.config.model_provider;
      const response = await client.threadStart({
        approvalPolicy: null,
        cwd,
        model: null,
        modelProvider: typeof configuredProvider === "string" ? configuredProvider : null,
        sandbox: null,
        serviceName: "hcode-desktop",
        threadSource: "hcode-desktop",
      });
      await client.threadSetName({ name: TEMPORARY_THREAD_TITLE, threadId: response.thread.id });
      const thread: Thread = { ...response.thread, name: TEMPORARY_THREAD_TITLE };
      commitIndexedList({
        backwardsCursor: null,
        data: mergeThreadCollections([thread], indexedThreadListRef.current?.data, snapshot.threadList?.data),
        nextCursor: null,
      });
      await activateThread(thread.id, cwd);
      void refreshAllThreads().catch(() => undefined);
      return thread.id;
    })();
    createThreadPromiseRef.current = creation;
    try {
      return await creation;
    } finally {
      if (createThreadPromiseRef.current === creation) createThreadPromiseRef.current = null;
    }
  }, [activateThread, commitIndexedList, getIndexClient, refreshAllThreads]);

  const startThread = useCallback(async (cwd?: string) => {
    await createThreadInWorkspace(cwd);
  }, [createThreadInWorkspace]);

  const selectThread = useCallback(async (threadId: string) => {
    let thread = findIndexedThread(threadId);
    if (!thread) {
      try {
        thread = (await (await getIndexClient()).threadRead({ includeTurns: false, threadId })).thread;
        commitIndexedList({
          backwardsCursor: null,
          data: mergeThreadCollections([thread], indexedThreadListRef.current?.data),
          nextCursor: null,
        });
      } catch (error) {
        if (isMissingThreadError(error)) throw new Error("该会话已不存在或已被删除");
        throw error;
      }
    }
    await activateThread(threadId, thread.cwd);
  }, [activateThread, commitIndexedList, findIndexedThread, getIndexClient]);

  const sendMessage = useCallback(async (text: string, attachments?: RuntimeMessageAttachment[]) => {
    const resolvedAttachments = attachments ?? [];
    if (!text.trim() && resolvedAttachments.length === 0) return;

    let snapshot = rawRuntimeRef.current;
    let threadId = snapshot.selectedThreadId;
    let intendedCwd = snapshot.selectedThread?.cwd || activeWorkspaceRef.current || snapshot.connection.workspaceRoot;

    if (!threadId) {
      threadId = await createThreadInWorkspace(intendedCwd);
      snapshot = rawRuntimeRef.current;
      intendedCwd = snapshot.selectedThread?.cwd || intendedCwd;
    } else {
      try {
        await (await getIndexClient()).threadRead({ includeTurns: false, threadId });
      } catch (error) {
        if (!isMissingThreadError(error)) throw error;
        threadId = await createThreadInWorkspace(intendedCwd);
        snapshot = rawRuntimeRef.current;
      }
    }

    if (intendedCwd && normalizeWorkspacePath(snapshot.connection.workspaceRoot) !== normalizeWorkspacePath(intendedCwd)) {
      await activateThread(threadId, intendedCwd);
    } else if (rawRuntimeRef.current.selectedThreadId !== threadId) {
      await activateThread(threadId, intendedCwd);
    }

    const temporaryTitle = rawRuntimeRef.current.selectedThread?.title === TEMPORARY_THREAD_TITLE;
    await rawRuntimeRef.current.sendMessage(text, resolvedAttachments);

    if (temporaryTitle) {
      const title = deriveAutomaticThreadTitle(text, resolvedAttachments.length > 0);
      try {
        await rawRuntimeRef.current.setSelectedThreadName(title);
        const current = indexedThreadListRef.current;
        if (current) {
          commitIndexedList({
            ...current,
            data: current.data.map((thread) => thread.id === threadId ? { ...thread, name: title } : thread),
          });
        }
      } catch {
        // Sending succeeded; title synchronization can be repaired by the next refresh.
      }
    }
    void refreshAllThreads().catch(() => undefined);
  }, [activateThread, commitIndexedList, createThreadInWorkspace, getIndexClient, refreshAllThreads]);

  const listThreads = useCallback(async (params: Omit<ThreadListParams, "cwd">) => {
    return fetchCompleteThreadList(await getIndexClient(), params);
  }, [getIndexClient]);

  const refreshThreadList = useCallback(async () => refreshAllThreads(), [refreshAllThreads]);
  const loadMoreThreads = useCallback(async () => null, []);

  const archiveThread = useCallback(async (threadId: string) => {
    const wasSelected = rawRuntimeRef.current.selectedThreadId === threadId;
    if (wasSelected) {
      desiredThreadIdRef.current = null;
      clearSelectedThreadId();
    }
    try {
      const response = await (await getIndexClient()).threadArchive({ threadId });
      if (wasSelected) await rawRuntimeRef.current.refreshThreadList();
      await refreshAllThreads();
      return response;
    } catch (error) {
      if (wasSelected) {
        desiredThreadIdRef.current = threadId;
        storeSelectedThreadId(threadId);
      }
      throw error;
    }
  }, [getIndexClient, refreshAllThreads]);

  const archiveSelectedThread = useCallback(async () => {
    const threadId = rawRuntimeRef.current.selectedThreadId;
    if (!threadId) throw new Error("没有可归档的真实任务");
    return archiveThread(threadId);
  }, [archiveThread]);

  const deleteThread = useCallback(async (threadId: string) => {
    const wasSelected = rawRuntimeRef.current.selectedThreadId === threadId;
    if (wasSelected) {
      desiredThreadIdRef.current = null;
      clearSelectedThreadId();
    }
    try {
      const response = await (await getIndexClient()).threadDelete({ threadId });
      if (wasSelected) await rawRuntimeRef.current.refreshThreadList();
      await refreshAllThreads();
      return response;
    } catch (error) {
      if (wasSelected) {
        desiredThreadIdRef.current = threadId;
        storeSelectedThreadId(threadId);
      }
      throw error;
    }
  }, [getIndexClient, refreshAllThreads]);

  const deleteSelectedThread = useCallback(async () => {
    const threadId = rawRuntimeRef.current.selectedThreadId;
    if (!threadId) throw new Error("没有可删除的真实任务");
    return deleteThread(threadId);
  }, [deleteThread]);

  const updateThread = useCallback(async (threadId: string, updates: { cwd?: string; name?: string }) => {
    if (updates.cwd !== undefined) throw new Error("当前 app-server 不支持修改会话工作目录，不能移动到其他项目");
    if (updates.name === undefined) return;
    const name = updates.name.trim();
    if (!name) throw new Error("会话名称不能为空");

    const response = rawRuntimeRef.current.selectedThreadId === threadId
      ? await rawRuntimeRef.current.setSelectedThreadName(name)
      : await (await getIndexClient()).threadSetName({ name, threadId });
    const current = indexedThreadListRef.current;
    if (current) {
      commitIndexedList({
        ...current,
        data: current.data.map((thread) => thread.id === threadId ? { ...thread, name } : thread),
      });
    }
    void refreshAllThreads().catch(() => undefined);
    return response;
  }, [commitIndexedList, getIndexClient, refreshAllThreads]);

  useEffect(() => {
    if (rawRuntime.connection.status !== "connected") {
      restorePendingRef.current = true;
      resetIndexClient();
      return;
    }

    let cancelled = false;
    void refreshAllThreads().then(async (threadList) => {
      if (cancelled) return;
      const desiredThreadId = desiredThreadIdRef.current;
      if (desiredThreadId) {
        const desiredThread = threadList.data.find((thread) => thread.id === desiredThreadId);
        if (desiredThread && rawRuntimeRef.current.selectedThreadId !== desiredThreadId) {
          restoringThreadRef.current = true;
          try {
            await activateThread(desiredThread.id, desiredThread.cwd);
          } finally {
            restoringThreadRef.current = false;
          }
          if (cancelled) return;
        } else if (!desiredThread) {
          desiredThreadIdRef.current = null;
          clearSelectedThreadId();
        }
      }
      restorePendingRef.current = false;
      const selectedThreadId = rawRuntimeRef.current.selectedThreadId;
      if (!desiredThreadIdRef.current && selectedThreadId) {
        desiredThreadIdRef.current = selectedThreadId;
        storeSelectedThreadId(selectedThreadId);
      }
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [activateThread, rawRuntime.connection.status, rawRuntime.connection.url, refreshAllThreads, resetIndexClient]);

  useEffect(() => {
    const selectedThreadId = rawRuntime.selectedThreadId;
    if (
      rawRuntime.connection.status !== "connected"
      || restorePendingRef.current
      || restoringThreadRef.current
      || !selectedThreadId
    ) return;
    desiredThreadIdRef.current = selectedThreadId;
    storeSelectedThreadId(selectedThreadId);
  }, [rawRuntime.connection.status, rawRuntime.selectedThreadId]);

  useEffect(() => {
    if (rawRuntime.connection.status !== "connected") return;
    const refresh = () => void refreshAllThreads().catch(() => undefined);
    window.addEventListener("focus", refresh);
    window.addEventListener("hcode:thread-index-refresh", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("hcode:thread-index-refresh", refresh);
    };
  }, [rawRuntime.connection.status, refreshAllThreads]);

  useEffect(() => () => resetIndexClient(), [resetIndexClient]);

  const exposedThreadList = useMemo(() => mergeThreadListResponses(
    indexedThreadList,
    rawRuntime.threadList,
    rawRuntime.threadRead?.thread ?? null,
  ), [indexedThreadList, rawRuntime.threadList, rawRuntime.threadRead?.thread]);

  return {
    ...rawRuntime,
    archiveSelectedThread,
    archiveThread,
    deleteSelectedThread,
    deleteThread,
    errors: indexError ? { ...rawRuntime.errors, "thread/index": indexError } : rawRuntime.errors,
    listThreads,
    loadMoreThreads,
    refreshThreadList,
    selectThread,
    sendMessage,
    startThread,
    threadList: exposedThreadList,
    updateThread,
  };
}
