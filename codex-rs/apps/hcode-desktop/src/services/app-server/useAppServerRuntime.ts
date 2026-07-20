import { useEffect, useRef, useState } from 'react';
import { AppServerRuntimeClient } from './runtimeClient';
import { AppServerMethods } from './methods';
import { useAppStore } from '@/stores/appStore';
import {
  approvalRequestKey,
  commandApprovalResponse,
  fileChangeApprovalResponse,
  permissionApprovalResponse,
} from './approvalResponses';
import { reconnectDelayMs } from './reconnectPolicy';

const AUTO_APPROVE = false;

export function useAppServerRuntime() {
  const wsUrl = useAppStore((s) => s.wsUrl);
  const setConnectionStatus = useAppStore((s) => s.setConnectionStatus);
  const setRuntimeConnection = useAppStore((s) => s.setRuntimeConnection);
  const setServerInfo = useAppStore((s) => s.setServerInfo);
  const upsertThread = useAppStore((s) => s.upsertThread);
  const removeThread = useAppStore((s) => s.removeThread);
  const upsertTurn = useAppStore((s) => s.upsertTurn);
  const upsertItem = useAppStore((s) => s.upsertItem);
  const appendAgentMessageDelta = useAppStore((s) => s.appendAgentMessageDelta);
  const setItemOutput = useAppStore((s) => s.setItemOutput);
  const setDiff = useAppStore((s) => s.setDiff);
  const setWarning = useAppStore((s) => s.setWarning);
  const setModels = useAppStore((s) => s.setModels);
  const addPendingApproval = useAppStore((s) => s.addPendingApproval);
  const removePendingApproval = useAppStore((s) => s.removePendingApproval);
  const addPendingUserInput = useAppStore((s) => s.addPendingUserInput);
  const removePendingUserInput = useAppStore((s) => s.removePendingUserInput);

  const clientRef = useRef<AppServerRuntimeClient | null>(null);
  const methodsRef = useRef<AppServerMethods | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const client = new AppServerRuntimeClient(wsUrl);
    const methods = new AppServerMethods(client);
    let disposed = false;
    let connecting = false;
    let reconnectAttempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    clientRef.current = client;
    methodsRef.current = methods;

    const scheduleReconnect = () => {
      if (disposed || connecting || reconnectTimer) return;
      const attempt = reconnectAttempt++;
      const delay = reconnectDelayMs(attempt);
      const details = client.getConnectionDetails();
      setRuntimeConnection(details, attempt + 1, Date.now() + delay);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        void initializeRuntime();
      }, delay);
    };

    const initializeRuntime = async () => {
      if (disposed || connecting) return;
      connecting = true;
      try {
        await client.connect();
        const resp = await methods.initialize({
          clientInfo: {
            name: 'hcode-desktop',
            title: 'HCode Desktop',
            version: '0.1.0',
          },
          capabilities: {
            experimentalApi: true,
            requestAttestation: false,
          },
        });
        if (disposed) return;
        setServerInfo({
          codexHome: resp.codexHome,
          platformOs: resp.platformOs,
        });
        client.notify('initialized');
        const [threads, models] = await Promise.all([
          methods.threadList({
            limit: 100,
            sortKey: 'updated_at',
            sortDirection: 'desc',
            sourceKinds: ['cli', 'vscode', 'exec', 'appServer', 'subAgent', 'subAgentReview', 'subAgentCompact', 'subAgentThreadSpawn', 'subAgentOther', 'unknown'],
          }),
          methods.modelList({ limit: 100 }),
        ]);
        if (disposed) return;
        threads.data.forEach(upsertThread);
        const activeThreadId = useAppStore.getState().activeThreadId;
        if (activeThreadId && threads.data.some((thread) => thread.id === activeThreadId)) {
          try {
            const restored = await methods.threadRead({ threadId: activeThreadId, includeTurns: true });
            upsertThread(restored.thread);
            restored.thread.turns.forEach((turn) => {
              upsertTurn(restored.thread.id, turn);
              turn.items.forEach((item) => upsertItem(restored.thread.id, turn.id, item));
            });
          } catch (error) {
            setWarning(`当前任务未能恢复完整时间线：${error instanceof Error ? error.message : String(error)}`);
          }
        }
        setModels(models.data);
        reconnectAttempt = 0;
        setRuntimeConnection(client.getConnectionDetails());
        setIsReady(true);
      } catch (err) {
        if (!disposed) {
          console.error('[AppServer] init failed:', err instanceof Error ? err.message : String(err));
          setConnectionStatus('error');
        }
      } finally {
        connecting = false;
        if (!disposed && client.getStatus() !== 'connected') {
          scheduleReconnect();
        }
      }
    };

    // Track connection status
    const unsubStatus = client.onStatusChange((details) => {
      setConnectionStatus(details.status);
      setRuntimeConnection(details);
      if (details.status !== 'connected') {
        setIsReady(false);
        scheduleReconnect();
      }
    });

    // --- Notification handlers ---

    client.onNotification('thread/started', (params) => {
      upsertThread(params.thread);
    });

    client.onNotification('thread/status/changed', (params) => {
      const thread = useAppStore.getState().threads.get(params.threadId);
      if (thread) upsertThread({ ...thread, status: params.status });
    });

    client.onNotification('thread/archived', (params) => {
      removeThread(params.threadId);
    });

    client.onNotification('thread/deleted', (params) => {
      removeThread(params.threadId);
    });

    client.onNotification('thread/name/updated', (params) => {
      const store = useAppStore.getState();
      const thread = store.threads.get(params.threadId);
      if (thread) {
        upsertThread({ ...thread, name: params.threadName ?? null });
      }
    });

    client.onNotification('turn/started', (params) => {
      upsertTurn(params.threadId, params.turn);
    });

    client.onNotification('turn/completed', (params) => {
      upsertTurn(params.threadId, params.turn);
    });

    client.onNotification('item/started', (params) => {
      upsertItem(params.threadId, params.turnId, params.item);
    });

    client.onNotification('item/completed', (params) => {
      upsertItem(params.threadId, params.turnId, params.item);
    });

    client.onNotification('item/agentMessage/delta', (params) => {
      appendAgentMessageDelta(params.itemId, params.delta);
    });

    client.onNotification('item/commandExecution/outputDelta', (params) => {
      const store = useAppStore.getState();
      const current = store.commandOutputBuffer.get(params.itemId) ?? '';
      setItemOutput(params.itemId, current + params.delta);
    });

    client.onNotification('item/fileChange/patchUpdated', (params) => {
      const store = useAppStore.getState();
      const items = store.itemsByThread.get(params.threadId);
      if (items) {
        const item = items.get(params.itemId);
        if (item && item.type === 'fileChange') {
          upsertItem(params.threadId, params.turnId, {
            ...item,
            changes: params.changes,
          });
        }
      }
    });

    client.onNotification('turn/diff/updated', (params) => {
      setDiff(params.turnId, params.diff);
    });

    client.onNotification('model/rerouted', (params) => {
      setWarning(`模型重路由: ${params.fromModel} → ${params.toModel}`);
    });

    client.onNotification('warning', (params) => {
      setWarning(params.message);
    });

    // --- Server request handlers ---

    client.onServerRequest('item/commandExecution/requestApproval', (params) => {
      const requestId = approvalRequestKey(params.itemId, params.approvalId);
      if (AUTO_APPROVE) {
        return Promise.resolve(commandApprovalResponse('approve'));
      }
      return new Promise((resolve) => {
        addPendingApproval({
          requestId,
          threadId: params.threadId,
          type: 'commandExecution',
          payload: params,
          resolve: (decision) => {
            removePendingApproval(requestId);
            resolve(commandApprovalResponse(decision));
          },
        });
      });
    });

    client.onServerRequest('item/fileChange/requestApproval', (params) => {
      if (AUTO_APPROVE) {
        return Promise.resolve(fileChangeApprovalResponse('approve'));
      }
      return new Promise((resolve) => {
        addPendingApproval({
          requestId: params.itemId,
          threadId: params.threadId,
          type: 'fileChange',
          payload: params,
          resolve: (decision) => {
            removePendingApproval(params.itemId);
            resolve(fileChangeApprovalResponse(decision));
          },
        });
      });
    });

    client.onServerRequest('item/permissions/requestApproval', (params) => {
      if (AUTO_APPROVE) {
        return Promise.resolve(permissionApprovalResponse('approve', params.permissions));
      }
      return new Promise((resolve) => {
        addPendingApproval({
          requestId: params.itemId,
          threadId: params.threadId,
          type: 'permissions',
          payload: params,
          resolve: (decision) => {
            removePendingApproval(params.itemId);
            resolve(permissionApprovalResponse(decision, params.permissions));
          },
        });
      });
    });

    client.onServerRequest('item/tool/requestUserInput', (params) => {
      return new Promise((resolve) => {
        addPendingUserInput({
          requestId: params.itemId,
          threadId: params.threadId,
          questions: params.questions,
          resolve: (response) => {
            removePendingUserInput(params.itemId);
            resolve(response);
          },
        });
      });
    });

    // --- Connect and initialize ---
    void initializeRuntime();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      unsubStatus();
      client.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wsUrl]);

  return {
    client: clientRef.current,
    methods: methodsRef.current,
    isReady,
  };
}
