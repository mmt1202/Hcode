/**
 * Runtime-owned task lifecycle contracts. The UI renders only values returned
 * by this controller and never synthesizes task history, usage, or agents.
 */
export type TaskLifecycleCapability = 'history' | 'fork' | 'remove' | 'rename' | 'drafts' | 'queue' | 'usage' | 'transfer' | 'fileReferences' | 'inlineReview' | 'preview' | 'agents' | 'retry';
export type TaskLifecycleOperation = 'loading' | 'forking' | 'removing' | 'renaming' | 'restoringDraft' | 'queueing' | 'reorderingQueue' | 'importing' | 'exporting' | 'addingReference' | 'creatingReview' | 'openingPreview' | 'retrying';
export type TaskRuntimeErrorKind = 'network' | 'model' | 'tool' | 'permission' | 'runtime' | 'unknown';
export type TaskQueueState = 'pending' | 'sending' | 'blocked';
export type TaskAgentState = 'queued' | 'working' | 'waiting' | 'completed' | 'failed' | 'stopped';

export interface TaskLifecycleCapabilities { [capability: string]: { available: boolean; reason?: string } }
export interface TaskHistoryRecord { id: string; title: string; preview?: string; cwd?: string; createdAt: number; updatedAt: number; archived?: boolean; forkedFrom?: { taskId: string; turnId?: string }; }
export interface TaskTurnReference { taskId: string; turnId?: string; }
export interface TaskForkResult { task: TaskHistoryRecord; source: TaskTurnReference; }
export interface TaskDeletionPreview { taskId: string; title: string; message: string; affectedTurns: number; affectedDrafts: number; irreversible: boolean; }
export interface TaskTitleState { taskId: string; title: string; source: 'automatic' | 'manual'; updatedAt: number; }
export interface TaskDraft { taskId: string; content: string; updatedAt: number; restorePolicy: 'always' | 'ask' | 'never'; }
export interface QueuedTaskRequest { id: string; content: string; createdAt: number; state: TaskQueueState; blockedReason?: string; }
export interface TaskUsage { inputTokens?: number; outputTokens?: number; cachedInputTokens?: number; contextTokens?: number; contextWindow?: number; cost?: { amount: number; currency: string; basis: 'runtime-reported' | 'estimated' }; }
/** Export bundles are sanitized by the Runtime before reaching the UI. */
export interface TaskTransferBundle { schemaVersion: number; task: TaskHistoryRecord; exportedAt: number; turns: unknown[]; metadata?: Record<string, unknown>; sensitiveDataExcluded: true; }
export interface TaskFileReference { id: string; path: string; label?: string; lineStart?: number; lineEnd?: number; addedAt: number; }
export interface InlineReviewRequest { id: string; taskId: string; filePath: string; lineStart: number; lineEnd?: number; instruction: string; createdAt: number; }
export interface LocalPreview { url: string; title?: string; riskNotice?: string; }
export interface TaskAgent { id: string; name: string; role: string; state: TaskAgentState; summary?: string; latestMessage?: string; result?: string; startedAt?: number; updatedAt: number; }
export interface TaskRuntimeError { kind: TaskRuntimeErrorKind; title: string; message: string; recoverable?: boolean; details?: string; }

export interface TaskLifecycleSnapshot { activeTaskId?: string; history: TaskHistoryRecord[]; title?: TaskTitleState; draft?: TaskDraft; queue: QueuedTaskRequest[]; usage?: TaskUsage; fileReferences: TaskFileReference[]; reviews: InlineReviewRequest[]; preview?: LocalPreview; agents: TaskAgent[]; errors: TaskRuntimeError[]; capabilities: TaskLifecycleCapabilities; refreshedAt: number; }

/** The complete boundary the host must connect to actual app-server state. */
export interface TaskLifecycleController {
  load(taskId?: string, signal?: AbortSignal): Promise<TaskLifecycleSnapshot>;
  fork?(source: TaskTurnReference): Promise<TaskForkResult>;
  getDeletionPreview?(taskId: string): Promise<TaskDeletionPreview>;
  remove?(taskId: string): Promise<void>;
  rename?(taskId: string, title: string): Promise<TaskTitleState>;
  restoreDraft?(taskId: string): Promise<TaskDraft | null>;
  discardDraft?(taskId: string): Promise<void>;
  enqueue?(taskId: string, content: string): Promise<QueuedTaskRequest>;
  reorderQueue?(taskId: string, requestIds: string[]): Promise<QueuedTaskRequest[]>;
  removeQueuedRequest?(taskId: string, requestId: string): Promise<void>;
  retry?(taskId: string, error: TaskRuntimeError): Promise<void>;
  exportTask?(taskId: string): Promise<TaskTransferBundle>;
  importTask?(bundle: TaskTransferBundle): Promise<TaskHistoryRecord>;
  addFileReference?(taskId: string, reference: Omit<TaskFileReference, 'id' | 'addedAt'>): Promise<TaskFileReference>;
  removeFileReference?(taskId: string, referenceId: string): Promise<void>;
  createInlineReview?(input: Omit<InlineReviewRequest, 'id' | 'taskId' | 'createdAt'>): Promise<InlineReviewRequest>;
  openPreview?(taskId: string): Promise<LocalPreview>;
}

export interface TaskLifecycleMatureProps { controller: TaskLifecycleController; taskId?: string; className?: string; onOpenTask?: (taskId: string) => void; onUseDraft?: (draft: TaskDraft) => void; onImportBundle?: (bundle: TaskTransferBundle) => Promise<void> | void; }
