import { create } from 'zustand';
import type { Thread } from '@generated/app-server/v2/Thread';
import type { Turn } from '@generated/app-server/v2/Turn';
import type { ThreadItem } from '@generated/app-server/v2/ThreadItem';
import type { Model } from '@generated/app-server/v2/Model';
import type { HcodeSettingsReadResponse } from '@generated/app-server/v2/HcodeSettingsReadResponse';
import type { ConnectionStatus } from '@/services/app-server/runtimeClient';

export type PendingApproval = {
  requestId: string;
  type: 'commandExecution' | 'fileChange' | 'permissions' | 'userInput';
  payload: unknown;
  resolve: (decision: 'approve' | 'deny') => void;
};

export interface AppState {
  wsUrl: string;
  connectionStatus: ConnectionStatus;
  serverInfo: { codexHome: string; platformOs: string } | null;

  threads: Map<string, Thread>;
  activeThreadId: string | null;
  turnsByThread: Map<string, Map<string, Turn>>;
  itemsByThread: Map<string, Map<string, ThreadItem>>;
  agentMessageDeltaBuffer: Map<string, string>;
  commandOutputBuffer: Map<string, string>;
  diffByTurn: Map<string, string>;
  pendingApprovals: Map<string, PendingApproval>;

  models: Model[];
  settings: HcodeSettingsReadResponse | null;

  activePanel: 'chat' | 'settings' | 'hcode';
  activeSideRail: 'threads' | 'search' | 'plugins' | 'settings';
  settingsPage: string;
  warningMessage: string | null;

  // Actions
  setConnectionStatus: (status: ConnectionStatus) => void;
  setServerInfo: (info: { codexHome: string; platformOs: string }) => void;
  upsertThread: (thread: Thread) => void;
  removeThread: (threadId: string) => void;
  setActiveThread: (threadId: string | null) => void;
  upsertTurn: (threadId: string, turn: Turn) => void;
  appendAgentMessageDelta: (itemId: string, delta: string) => void;
  setItemOutput: (itemId: string, output: string) => void;
  upsertItem: (threadId: string, turnId: string, item: ThreadItem) => void;
  setDiff: (turnId: string, diff: string) => void;
  addPendingApproval: (approval: PendingApproval) => void;
  removePendingApproval: (requestId: string) => void;
  setModels: (models: Model[]) => void;
  setSettings: (settings: HcodeSettingsReadResponse) => void;
  setActivePanel: (panel: 'chat' | 'settings' | 'hcode') => void;
  setActiveSideRail: (rail: 'threads' | 'search' | 'plugins' | 'settings') => void;
  setSettingsPage: (page: string) => void;
  setWarning: (message: string | null) => void;
}

const DEFAULT_WS_URL =
  (typeof window !== 'undefined' && (window as unknown as Record<string, unknown>).__HCODE_WS_URL as string) ||
  (import.meta as { env?: Record<string, string> }).env?.VITE_HCODE_APP_SERVER_WS_URL ||
  'ws://127.0.0.1:4222';

export const useAppStore = create<AppState>((set) => ({
  wsUrl: DEFAULT_WS_URL,
  connectionStatus: 'disconnected',
  serverInfo: null,

  threads: new Map(),
  activeThreadId: null,
  turnsByThread: new Map(),
  itemsByThread: new Map(),
  agentMessageDeltaBuffer: new Map(),
  commandOutputBuffer: new Map(),
  diffByTurn: new Map(),
  pendingApprovals: new Map(),

  models: [],
  settings: null,

  activePanel: 'chat',
  activeSideRail: 'threads',
  settingsPage: 'general',
  warningMessage: null,

  setConnectionStatus: (status) => set({ connectionStatus: status }),

  setServerInfo: (info) => set({ serverInfo: info }),

  upsertThread: (thread) =>
    set((state) => {
      const threads = new Map(state.threads);
      threads.set(thread.id, thread);
      return { threads };
    }),

  removeThread: (threadId) =>
    set((state) => {
      const threads = new Map(state.threads);
      threads.delete(threadId);
      return {
        threads,
        activeThreadId: state.activeThreadId === threadId ? null : state.activeThreadId,
      };
    }),

  setActiveThread: (threadId) => set({ activeThreadId: threadId }),

  upsertTurn: (threadId, turn) =>
    set((state) => {
      const turnsByThread = new Map(state.turnsByThread);
      const turns = new Map(turnsByThread.get(threadId) ?? new Map());
      turns.set(turn.id, turn);
      turnsByThread.set(threadId, turns);
      return { turnsByThread };
    }),

  appendAgentMessageDelta: (itemId, delta) =>
    set((state) => {
      const agentMessageDeltaBuffer = new Map(state.agentMessageDeltaBuffer);
      const current = agentMessageDeltaBuffer.get(itemId) ?? '';
      agentMessageDeltaBuffer.set(itemId, current + delta);
      return { agentMessageDeltaBuffer };
    }),

  setItemOutput: (itemId, output) =>
    set((state) => {
      const commandOutputBuffer = new Map(state.commandOutputBuffer);
      commandOutputBuffer.set(itemId, output);
      return { commandOutputBuffer };
    }),

  upsertItem: (threadId, _turnId, item) =>
    set((state) => {
      const itemsByThread = new Map(state.itemsByThread);
      const items = new Map(itemsByThread.get(threadId) ?? new Map());
      items.set(item.id, item);
      itemsByThread.set(threadId, items);
      return { itemsByThread };
    }),

  setDiff: (turnId, diff) =>
    set((state) => {
      const diffByTurn = new Map(state.diffByTurn);
      diffByTurn.set(turnId, diff);
      return { diffByTurn };
    }),

  addPendingApproval: (approval) =>
    set((state) => {
      const pendingApprovals = new Map(state.pendingApprovals);
      pendingApprovals.set(approval.requestId, approval);
      return { pendingApprovals };
    }),

  removePendingApproval: (requestId) =>
    set((state) => {
      const pendingApprovals = new Map(state.pendingApprovals);
      pendingApprovals.delete(requestId);
      return { pendingApprovals };
    }),

  setModels: (models) => set({ models }),

  setSettings: (settings) => set({ settings }),

  setActivePanel: (panel) => set({ activePanel: panel }),

  setActiveSideRail: (rail) => set({ activeSideRail: rail }),

  setSettingsPage: (page) => set({ settingsPage: page }),

  setWarning: (message) => set({ warningMessage: message }),
}));
