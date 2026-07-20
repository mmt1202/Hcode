export type TerminalRequest = (method: string, params: Record<string, unknown>) => Promise<unknown>;
export type Availability = 'ready' | 'unavailable' | 'error';
export type OutputStream = 'stdout' | 'stderr';
export interface CommandPlan { processId: string; argv: readonly string[]; cwd: string | null; sandbox: string; approval: string; status: 'planned' | 'running' | 'exited' | 'cancelled'; }
export interface OutputChunk { id: string; stream: OutputStream; text: string; receivedAt: number; }
export interface TerminalHistoryEntry { processId: string; argv: readonly string[]; status: string; startedAt: number; exitCode: number | null; }
export interface TerminalRuntimeBridge {
  listHistory(): readonly TerminalHistoryEntry[];
  currentPlan(): CommandPlan | null;
  subscribe(processId: string, receive: (chunk: OutputChunk) => void): () => void;
  start(plan: CommandPlan): Promise<void>;
  terminate(processId: string): Promise<void>;
  reconnect(processId: string): Promise<void>;
}
export interface TerminalSnapshot { availability: Availability; plan: CommandPlan | null; history: readonly TerminalHistoryEntry[] | null; output: readonly OutputChunk[]; error: string | null; }
export interface TerminalAction { availability: Availability; message: string; }
