export type CollaborationConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'degraded'
  | 'disconnected'
  | 'unavailable';

export type RemoteTaskStatus =
  | 'queued'
  | 'running'
  | 'waitingForApproval'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type TeamRole = 'owner' | 'admin' | 'member' | 'viewer';
export type MemberPresence = 'online' | 'away' | 'offline' | 'unknown';
export type ProjectPermission = 'owner' | 'edit' | 'comment' | 'view';

export type CollaborationCapabilityName =
  | 'listRemoteTasks'
  | 'readActivity'
  | 'postComment'
  | 'handoffTask'
  | 'changeMemberRole'
  | 'openRemoteTask'
  | 'refresh';

export interface CollaborationCapability {
  available: boolean;
  reason?: string;
}

export type CollaborationCapabilities = Record<
  CollaborationCapabilityName,
  CollaborationCapability
>;

export interface CollaborationConnection {
  status: CollaborationConnectionStatus;
  label?: string;
  endpoint?: string;
  observedAt?: number;
  error?: string;
}

export interface RemoteTaskActor {
  id: string;
  displayName: string;
  avatarUrl?: string;
}

export interface RemoteTaskRecord {
  id: string;
  title: string;
  summary?: string;
  status: RemoteTaskStatus;
  projectId: string;
  projectName: string;
  assignee?: RemoteTaskActor;
  createdBy?: RemoteTaskActor;
  createdAt: number;
  updatedAt: number;
  branch?: string;
  workspaceLabel?: string;
  approvalCount?: number;
  commentCount?: number;
  readonly?: boolean;
}

export interface TeamMemberRecord {
  id: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  role: TeamRole;
  presence: MemberPresence;
  presenceObservedAt?: number;
  joinedAt?: number;
  readonly?: boolean;
}

export interface SharedProjectRecord {
  id: string;
  name: string;
  repository?: string;
  branch?: string;
  permission: ProjectPermission;
  memberCount?: number;
  taskCount?: number;
  updatedAt?: number;
}

export type CollaborationActivityType =
  | 'comment'
  | 'taskStatus'
  | 'taskHandoff'
  | 'memberRole'
  | 'projectShared'
  | 'system';

export interface CollaborationActivityRecord {
  id: string;
  type: CollaborationActivityType;
  actor?: RemoteTaskActor;
  body: string;
  createdAt: number;
  metadata?: Record<string, string>;
}

export interface CollaborationActivityPage {
  items: CollaborationActivityRecord[];
  nextCursor?: string;
}

export interface CollaborationSnapshot {
  connection: CollaborationConnection;
  capabilities: CollaborationCapabilities;
  remoteTasks: RemoteTaskRecord[];
  members: TeamMemberRecord[];
  sharedProjects: SharedProjectRecord[];
  currentMemberId?: string;
  refreshedAt?: number;
}

export interface TaskHandoffInput {
  taskId: string;
  targetMemberId: string;
  note?: string;
}

/**
 * Runtime boundary for collaboration data. Implementations must return only
 * server-observed state and must not infer presence or synthesize remote tasks.
 */
export interface CollaborationCenterController {
  load(signal?: AbortSignal): Promise<CollaborationSnapshot>;
  loadTaskActivity?(
    taskId: string,
    cursor?: string,
    signal?: AbortSignal,
  ): Promise<CollaborationActivityPage>;
  postComment?(
    taskId: string,
    body: string,
  ): Promise<CollaborationActivityRecord>;
  handoffTask?(input: TaskHandoffInput): Promise<RemoteTaskRecord>;
  changeMemberRole?(
    memberId: string,
    role: TeamRole,
  ): Promise<TeamMemberRecord>;
  openRemoteTask?(taskId: string): Promise<void>;
}

export interface CollaborationCenterProps {
  controller: CollaborationCenterController;
  initialTaskId?: string;
  onClose?: () => void;
}

