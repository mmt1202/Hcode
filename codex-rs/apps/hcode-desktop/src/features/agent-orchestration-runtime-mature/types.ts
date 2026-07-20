export type AgentAvailability<T> = { availability: 'available'; value: T } | { availability: 'unavailable'; reason: string };
export type AgentThread = { id: string; name?: string | null; status?: string | null; updatedAt?: number | null; cwd?: string | null; sourceKind?: string | null };
export type AgentApproval = { id: string; threadId: string; title: string; kind: string; requestedAt?: number | null };
export type AgentUsage = { threadId?: string; inputTokens?: number; outputTokens?: number; cost?: number; currency?: string };
export type AgentRuntimeEvent = { id: string; threadId: string; kind: string; occurredAt?: number; detail?: string };

export interface AgentOrchestrationApi {
  threadList(): Promise<{ data: AgentThread[] }>;
  threadRead(threadId: string): Promise<{ thread: AgentThread }>;
  approvals?: () => Promise<AgentApproval[]>;
  usage?: () => Promise<AgentUsage[]>;
  events?: () => Promise<AgentRuntimeEvent[]>;
  openThread?: (threadId: string) => Promise<void>;
  resumeThread?: (threadId: string) => Promise<void>;
}

export interface AgentOrchestrationSnapshot {
  tasks: AgentThread[];
  approvals: AgentAvailability<AgentApproval[]>;
  usage: AgentAvailability<AgentUsage[]>;
  events: AgentAvailability<AgentRuntimeEvent[]>;
  hierarchy: AgentAvailability<readonly []>;
  controls: { create: AgentAvailability<null>; delegate: AgentAvailability<null>; stop: AgentAvailability<null>; recover: AgentAvailability<null> };
}

export interface AgentOrchestrationController {
  refresh(): Promise<void>;
  inspect(threadId: string): Promise<void>;
  open(threadId: string): Promise<void>;
  resume(threadId: string): Promise<AgentAvailability<null>>;
  getSnapshot(): AgentOrchestrationSnapshot;
  subscribe(listener: () => void): () => void;
}
