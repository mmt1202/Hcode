import { useEffect, useRef, useState } from 'react';
import { AppServerRuntimeClient } from './runtimeClient';
import { AppServerMethods } from './methods';
import { useAppStore } from '@/stores/appStore';

const AUTO_APPROVE = false;

export function useAppServerRuntime() {
  const wsUrl = useAppStore((s) => s.wsUrl);
  const setConnectionStatus = useAppStore((s) => s.setConnectionStatus);
  const setServerInfo = useAppStore((s) => s.setServerInfo);
  const upsertThread = useAppStore((s) => s.upsertThread);
  const removeThread = useAppStore((s) => s.removeThread);
  const upsertTurn = useAppStore((s) => s.upsertTurn);
  const upsertItem = useAppStore((s) => s.upsertItem);
  const appendAgentMessageDelta = useAppStore((s) => s.appendAgentMessageDelta);
  const setItemOutput = useAppStore((s) => s.setItemOutput);
  const setDiff = useAppStore((s) => s.setDiff);
  const setWarning = useAppStore((s) => s.setWarning);
  const addPendingApproval = useAppStore((s) => s.addPendingApproval);
  const removePendingApproval = useAppStore((s) => s.removePendingApproval);

  const clientRef = useRef<AppServerRuntimeClient | null>(null);
  const methodsRef = useRef<AppServerMethods | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const client = new AppServerRuntimeClient(wsUrl);
    const methods = new AppServerMethods(client);
    clientRef.current = client;
    methodsRef.current = methods;

    // Track connection status
    const unsubStatus = client.onStatusChange((status) => {
      setConnectionStatus(status);
      if (status !== 'connected') setIsReady(false);
    });

    // --- Notification handlers ---

    client.onNotification('thread/started', (params) => {
      upsertThread(params.thread);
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
      if (AUTO_APPROVE) {
        return Promise.resolve({ decision: 'approve' });
      }
      return new Promise<{ decision: 'approve' | 'deny' }>((resolve) => {
        addPendingApproval({
          requestId: params.itemId,
          type: 'commandExecution',
          payload: params,
          resolve: (decision) => {
            removePendingApproval(params.itemId);
            resolve({ decision });
          },
        });
      });
    });

    client.onServerRequest('item/fileChange/requestApproval', (params) => {
      if (AUTO_APPROVE) {
        return Promise.resolve({ decision: 'approve' });
      }
      return new Promise<{ decision: 'approve' | 'deny' }>((resolve) => {
        addPendingApproval({
          requestId: params.itemId,
          type: 'fileChange',
          payload: params,
          resolve: (decision) => {
            removePendingApproval(params.itemId);
            resolve({ decision });
          },
        });
      });
    });

    client.onServerRequest('item/permissions/requestApproval', (params) => {
      if (AUTO_APPROVE) {
        return Promise.resolve({ decision: 'approve' });
      }
      return new Promise<{ decision: 'approve' | 'deny' }>((resolve) => {
        addPendingApproval({
          requestId: params.itemId,
          type: 'permissions',
          payload: params,
          resolve: (decision) => {
            removePendingApproval(params.itemId);
            resolve({ decision });
          },
        });
      });
    });

    client.onServerRequest('item/tool/requestUserInput', (params) => {
      return new Promise<{ decision: 'approve' | 'deny' }>((resolve) => {
        addPendingApproval({
          requestId: params.itemId,
          type: 'userInput',
          payload: params,
          resolve: (decision) => {
            removePendingApproval(params.itemId);
            resolve({ decision });
          },
        });
      });
    });

    // --- Connect and initialize ---
    client
      .connect()
      .then(() =>
        methods.initialize({
          clientInfo: {
            name: 'hcode-desktop',
            title: 'HCode Desktop',
            version: '0.1.0',
          },
          capabilities: {
            experimentalApi: true,
            requestAttestation: false,
          },
        }),
      )
      .then((resp) => {
        setServerInfo({
          codexHome: resp.codexHome,
          platformOs: resp.platformOs,
        });
        setIsReady(true);
      })
      .catch((err: Error) => {
        console.error('[AppServer] init failed:', err.message);
        setConnectionStatus('error');
      });

    return () => {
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
