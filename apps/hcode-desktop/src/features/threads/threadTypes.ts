export type TimelineItemSource = "snapshot" | "notification" | "optimistic";

export interface TimelineIdentity {
  key: string;
  threadId: string;
  turnId: string | null;
  protocolItemId: string | null;
  source: TimelineItemSource;
}

export type TranscriptItemContent =
  | { type: "userMessage"; id: string; text: string; createdAt: number; pending?: boolean }
  | { type: "agentMessage"; id: string; text: string; createdAt: number }
  | { type: "reasoning"; id: string; text: string; createdAt: number }
  | { type: "plan"; id: string; text: string; createdAt: number }
  | {
      type: "commandExecution";
      id: string;
      command: string;
      status: "queued" | "running" | "completed" | "failed";
      output: string;
      createdAt: number;
      cwd?: string;
      durationMs?: number | null;
      exitCode?: number | null;
    }
  | {
      type: "toolCall";
      id: string;
      name: string;
      status: "queued" | "running" | "completed" | "failed";
      input: string;
      output: string;
      createdAt: number;
      durationMs?: number | null;
    }
  | {
      type: "approvalRequest";
      id: string;
      title: string;
      description: string;
      status: "pending" | "submitting" | "approved" | "denied" | "failed";
      error?: string | null;
      createdAt: number;
    }
  | { type: "diff"; id: string; filePath: string; hunks: string[]; createdAt: number; status?: string }
  | {
      type: "event";
      id: string;
      title: string;
      description: string;
      status: string;
      createdAt: number;
    };

export type TranscriptItem = TranscriptItemContent & TimelineIdentity;

export interface ApprovalRequestState {
  id: string | number;
  requestId: string | number;
  method: string;
  kind: "command" | "fileChange" | "permissions" | "toolUserInput";
  title: string;
  description: string;
  status: "pending" | "submitting" | "resolved" | "failed";
  error: string | null;
  threadId: string;
  turnId: string | null;
  itemId: string | null;
  payload: unknown;
}

export interface UsageStats {
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  contextWindow: number;
  totalCostUsd: number;
}

export interface ThreadState {
  threadId: string;
  title: string;
  cwd?: string;
  modelProvider?: string;
  status?: string;
  activeTurnId?: string | null;
  items: TranscriptItem[];
  usage: UsageStats;
}

export type ThreadEvent = TranscriptItem | ({ type: "usageUpdated" } & UsageStats);
