/**
 * Runtime-facing contracts for the mature scheduler center.
 *
 * The desktop module must never calculate or persist schedules locally. Every
 * record rendered by the UI is supplied by a SchedulerCenterController.
 */

export type SchedulerCapabilityName =
  | 'list'
  | 'create'
  | 'update'
  | 'remove'
  | 'toggle'
  | 'runNow'
  | 'history'
  | 'logs'
  | 'retry';

export interface SchedulerCapabilityAvailability {
  available: boolean;
  reason?: string;
}

export type SchedulerCapabilities = Record<
  SchedulerCapabilityName,
  SchedulerCapabilityAvailability
>;

export type ScheduleFrequency =
  | 'manual'
  | 'once'
  | 'hourly'
  | 'daily'
  | 'weekdays'
  | 'weekly'
  | 'cron';

export type ScheduleLastStatus =
  | 'never'
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'missed';

export type ScheduleApprovalMode =
  | 'untrusted'
  | 'on-failure'
  | 'on-request'
  | 'never';

export type ScheduleSandboxMode =
  | 'read-only'
  | 'workspace-write'
  | 'danger-full-access';

export type ScheduleReasoningEffort = 'none' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';

export interface SchedulerProjectOption {
  id: string;
  name: string;
  workspaceRoot: string;
}

export interface SchedulerModelOption {
  id: string;
  label: string;
  description?: string;
  supportedReasoningEfforts?: ScheduleReasoningEffort[];
}

export interface ScheduleTiming {
  frequency: ScheduleFrequency;
  /** ISO-8601 timestamp for one-time schedules. */
  runAt?: string;
  /** Local wall-clock time in HH:mm form. */
  timeOfDay?: string;
  /** ISO weekday numbers, Monday=1 through Sunday=7. */
  weekdays?: number[];
  /** Runtime-owned cron expression for advanced schedules. */
  cronExpression?: string;
  timeZone: string;
}

export interface ScheduleRecord {
  id: string;
  name: string;
  description?: string;
  projectId: string;
  projectName?: string;
  workspaceRoot?: string;
  prompt: string;
  modelId?: string;
  modelLabel?: string;
  reasoningEffort?: ScheduleReasoningEffort;
  approvalMode: ScheduleApprovalMode;
  sandboxMode: ScheduleSandboxMode;
  timing: ScheduleTiming;
  enabled: boolean;
  lastStatus: ScheduleLastStatus;
  lastRunAt?: number;
  nextRunAt?: number;
  failureCount?: number;
  createdAt: number;
  updatedAt: number;
  readonly?: boolean;
}

export interface ScheduleDraft {
  id?: string;
  name: string;
  description?: string;
  projectId: string;
  prompt: string;
  modelId?: string;
  reasoningEffort?: ScheduleReasoningEffort;
  approvalMode: ScheduleApprovalMode;
  sandboxMode: ScheduleSandboxMode;
  timing: ScheduleTiming;
  enabled: boolean;
}

export type ScheduleRunStatus =
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'missed';

export type ScheduleRunTrigger = 'scheduled' | 'manual' | 'retry';

export interface ScheduleRunRecord {
  id: string;
  scheduleId: string;
  scheduleName: string;
  projectId?: string;
  projectName?: string;
  status: ScheduleRunStatus;
  trigger: ScheduleRunTrigger;
  queuedAt?: number;
  startedAt?: number;
  finishedAt?: number;
  durationMs?: number;
  attempt: number;
  summary?: string;
  error?: string;
  threadId?: string;
  turnId?: string;
}

export interface ScheduleRunLog {
  run: ScheduleRunRecord;
  prompt?: string;
  summary?: string;
  stdout?: string;
  stderr?: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    status: 'running' | 'succeeded' | 'failed';
    summary?: string;
  }>;
  changedFiles?: Array<{
    path: string;
    additions?: number;
    deletions?: number;
  }>;
}

export interface SchedulerSnapshot {
  schedules: ScheduleRecord[];
  projects: SchedulerProjectOption[];
  models: SchedulerModelOption[];
  capabilities: SchedulerCapabilities;
  timeZones?: string[];
  refreshedAt?: number;
}

export interface ScheduleRunQuery {
  scheduleId?: string;
  projectId?: string;
  status?: ScheduleRunStatus;
  from?: number;
  to?: number;
  cursor?: string;
  limit?: number;
}

export interface ScheduleRunPage {
  data: ScheduleRunRecord[];
  nextCursor?: string;
}

/**
 * Single data and mutation boundary for scheduler UI.
 * Optional methods must correspond to an available capability before use.
 */
export interface SchedulerCenterController {
  load(signal?: AbortSignal): Promise<SchedulerSnapshot>;
  create?(draft: ScheduleDraft): Promise<ScheduleRecord>;
  update?(id: string, draft: ScheduleDraft): Promise<ScheduleRecord>;
  remove?(id: string): Promise<void>;
  setEnabled?(id: string, enabled: boolean): Promise<ScheduleRecord>;
  runNow?(id: string): Promise<ScheduleRunRecord>;
  listRuns?(query: ScheduleRunQuery, signal?: AbortSignal): Promise<ScheduleRunPage>;
  getRunLog?(runId: string, signal?: AbortSignal): Promise<ScheduleRunLog>;
  retryRun?(runId: string): Promise<ScheduleRunRecord>;
}

export interface SchedulerCenterProps {
  controller: SchedulerCenterController;
  initialProjectId?: string;
  onClose?: () => void;
  onOpenTask?: (threadId: string) => void;
}

