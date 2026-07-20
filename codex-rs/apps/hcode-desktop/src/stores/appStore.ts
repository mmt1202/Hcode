import { create } from 'zustand';
import type { Thread } from '@generated/app-server/v2/Thread';
import type { Turn } from '@generated/app-server/v2/Turn';
import type { ThreadItem } from '@generated/app-server/v2/ThreadItem';
import type { Model } from '@generated/app-server/v2/Model';
import type { HcodeSettingsReadResponse } from '@generated/app-server/v2/HcodeSettingsReadResponse';
import type { ConnectionStatus, ConnectionStatusDetails } from '@/services/app-server/runtimeClient';
import type { ApprovalAction } from '@/services/app-server/approvalResponses';
import type { ToolRequestUserInputQuestion } from '@generated/app-server/v2/ToolRequestUserInputQuestion';
import type { ToolRequestUserInputResponse } from '@generated/app-server/v2/ToolRequestUserInputResponse';

export const PRODUCT_PANELS = [
  'chat', 'hcode', 'extensions', 'automation', 'settings', 'mcp', 'bots',
  'scheduler', 'inbox', 'review', 'collaboration', 'memory', 'performance',
  'runtime', 'updates', 'app-gallery', 'onboarding',
] as const;

export type ProductPanel = (typeof PRODUCT_PANELS)[number];

export interface NavigationEntry {
  panel: ProductPanel;
  projectCwd: string | null;
  taskId: string | null;
}

export type PendingApproval = {
  requestId: string;
  threadId: string;
  type: 'commandExecution' | 'fileChange' | 'permissions';
  payload: unknown;
  resolve: (decision: ApprovalAction) => void;
};

export interface PendingUserInput {
  requestId: string;
  threadId: string;
  questions: ToolRequestUserInputQuestion[];
  resolve: (response: ToolRequestUserInputResponse) => void;
}

export interface AppState {
  wsUrl: string;
  connectionStatus: ConnectionStatus;
  runtimeConnection: ConnectionStatusDetails & { reconnectAttempt: number; nextRetryAt: number | null };
  serverInfo: { codexHome: string; platformOs: string } | null;

  threads: Map<string, Thread>;
  activeThreadId: string | null;
  turnsByThread: Map<string, Map<string, Turn>>;
  itemsByThread: Map<string, Map<string, ThreadItem>>;
  agentMessageDeltaBuffer: Map<string, string>;
  commandOutputBuffer: Map<string, string>;
  diffByTurn: Map<string, string>;
  pendingApprovals: Map<string, PendingApproval>;
  pendingUserInputs: Map<string, PendingUserInput>;

  models: Model[];
  settings: HcodeSettingsReadResponse | null;
  selectedProjectCwd: string | null;

  activePanel: ProductPanel;
  activeSideRail: 'threads' | 'search' | 'plugins' | 'settings';
  settingsPage: string;
  warningMessage: string | null;
  inspectorOpen: boolean;
  navigationHistory: NavigationEntry[];
  navigationIndex: number;

  // Actions
  setConnectionStatus: (status: ConnectionStatus) => void;
  setRuntimeConnection: (details: ConnectionStatusDetails, reconnectAttempt?: number, nextRetryAt?: number | null) => void;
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
  addPendingUserInput: (request: PendingUserInput) => void;
  removePendingUserInput: (requestId: string) => void;
  setModels: (models: Model[]) => void;
  setSettings: (settings: HcodeSettingsReadResponse) => void;
  setSelectedProjectCwd: (cwd: string | null) => void;
  setActivePanel: (panel: ProductPanel) => void;
  setActiveSideRail: (rail: 'threads' | 'search' | 'plugins' | 'settings') => void;
  setSettingsPage: (page: string) => void;
  setWarning: (message: string | null) => void;
  setInspectorOpen: (open: boolean) => void;
  recordNavigation: (entry: NavigationEntry) => void;
  navigateHistory: (direction: 'back' | 'forward') => NavigationEntry | null;
}

const DEFAULT_WS_URL =
  (typeof window !== 'undefined' && (window as unknown as Record<string, unknown>).__HCODE_WS_URL as string) ||
  (import.meta as { env?: Record<string, string> }).env?.VITE_HCODE_APP_SERVER_WS_URL ||
  'ws://127.0.0.1:4222';

export const useAppStore = create<AppState>((set, get) => ({
  wsUrl: DEFAULT_WS_URL,
  connectionStatus: 'disconnected',
  runtimeConnection: { status: 'disconnected', reason: null, closeCode: null, reconnectAttempt: 0, nextRetryAt: null },
  serverInfo: null,

  threads: new Map(),
  activeThreadId: null,
  turnsByThread: new Map(),
  itemsByThread: new Map(),
  agentMessageDeltaBuffer: new Map(),
  commandOutputBuffer: new Map(),
  diffByTurn: new Map(),
  pendingApprovals: new Map(),
  pendingUserInputs: new Map(),

  models: [],
  settings: null,
  selectedProjectCwd: typeof window === 'undefined' ? null : localStorage.getItem('hcode.selectedProjectCwd'),

  activePanel: 'chat',
  activeSideRail: 'threads',
  settingsPage: 'general',
  warningMessage: null,
  inspectorOpen: false,
  navigationHistory: [],
  navigationIndex: -1,

  setConnectionStatus: (status) => set({ connectionStatus: status }),

  setRuntimeConnection: (details, reconnectAttempt = 0, nextRetryAt = null) => set({
    connectionStatus: details.status,
    runtimeConnection: { ...details, reconnectAttempt, nextRetryAt },
  }),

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

  addPendingUserInput: (request) =>
    set((state) => {
      const pendingUserInputs = new Map(state.pendingUserInputs);
      pendingUserInputs.set(request.requestId, request);
      return { pendingUserInputs };
    }),

  removePendingUserInput: (requestId) =>
    set((state) => {
      const pendingUserInputs = new Map(state.pendingUserInputs);
      pendingUserInputs.delete(requestId);
      return { pendingUserInputs };
    }),

  setModels: (models) => set({ models }),

  setSettings: (settings) => set({ settings }),

  setSelectedProjectCwd: (selectedProjectCwd) => {
    if (selectedProjectCwd) {
      localStorage.setItem('hcode.selectedProjectCwd', selectedProjectCwd);
    } else {
      localStorage.removeItem('hcode.selectedProjectCwd');
    }
    set({ selectedProjectCwd });
  },

  setActivePanel: (panel) => set({ activePanel: panel }),

  setActiveSideRail: (rail) => set({ activeSideRail: rail }),

  setSettingsPage: (page) => set({ settingsPage: page }),

  setWarning: (message) => set({ warningMessage: message }),

  setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),

  recordNavigation: (entry) => set((state) => {
    const current = state.navigationHistory[state.navigationIndex];
    if (current?.panel === entry.panel && current.projectCwd === entry.projectCwd && current.taskId === entry.taskId) return {};
    const navigationHistory = [...state.navigationHistory.slice(0, state.navigationIndex + 1), entry].slice(-100);
    return { navigationHistory, navigationIndex: navigationHistory.length - 1 };
  }),

  navigateHistory: (direction) => {
    const state = get();
    const navigationIndex = direction === 'back' ? state.navigationIndex - 1 : state.navigationIndex + 1;
    const entry = state.navigationHistory[navigationIndex];
    if (!entry) return null;
    set({
      navigationIndex,
      activePanel: entry.panel,
      selectedProjectCwd: entry.projectCwd,
      activeThreadId: entry.taskId,
    });
    return entry;
  },
}));
