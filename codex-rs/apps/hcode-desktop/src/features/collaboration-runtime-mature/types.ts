export type Availability = 'available' | 'unavailable' | 'enterprise-runtime-required' | 'error';

export type Capability<T> =
  | { availability: 'available'; value: T }
  | { availability: Exclude<Availability, 'available'>; reason: string };

export type CollaborationPermission = 'owner' | 'maintainer' | 'contributor' | 'viewer' | 'approver';
export type CollaborationRequest = (method: string, params: Record<string, unknown>) => Promise<unknown>;
export type CollaborationRejectionCode =
  | 'teamNotFound'
  | 'memberNotFound'
  | 'permissionDenied'
  | 'enterpriseRuntimeDisabled'
  | 'invalidInput';

export interface CollaborationIdentity {
  teamId: string;
  actorId: string;
}

export interface CollaborationRejection {
  code: CollaborationRejectionCode;
  message: string;
  retryable: boolean;
}

export interface CollaborationTeam {
  id: string;
  name: string;
  enterpriseRuntimeEnabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CollaborationMember {
  id: string;
  actorId: string;
  role: CollaborationPermission;
  createdAt: number;
}

export interface CollaborationRemoteTask {
  id: string;
  threadId: string;
  requestedBy: string;
  runtimeDescription: string;
  status: 'runtimeRequired';
  runtimeBoundary: string;
  createdAt: number;
  updatedAt: number;
}

export interface SharedApproval {
  id: string;
  threadId: string;
  requestedBy: string;
  summary: string;
  status: 'pending' | 'approved' | 'rejected';
  resolvedBy: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CollaborationAuditEvent {
  id: string;
  actorId: string;
  action: string;
  targetId: string;
  occurredAt: number;
}

export interface CollaborationSnapshot {
  phase: 'idle' | 'loading' | 'ready' | 'error';
  identity: CollaborationIdentity;
  available: boolean;
  rejection: CollaborationRejection | null;
  team: CollaborationTeam | null;
  members: ReadonlyArray<CollaborationMember>;
  remoteTasks: ReadonlyArray<CollaborationRemoteTask>;
  approvals: ReadonlyArray<SharedApproval>;
  audit: ReadonlyArray<CollaborationAuditEvent>;
  error: string | null;
  updatedAt: number | null;
}

export interface CollaborationRuntimeApi {
  readSnapshot(): Promise<unknown>;
  resumeThread(threadId: string): Promise<void>;
  resolveApproval?(approvalId: string, decision: 'approved' | 'rejected'): Promise<void>;
}

export interface CollaborationRuntimeController {
  refresh(): Promise<void>;
  setIdentity(identity: CollaborationIdentity): Promise<void>;
  openThread(threadId: string): Promise<void>;
  createTeam(name: string, enterpriseRuntimeEnabled: boolean): Promise<Capability<null>>;
  addMember(memberActorId: string, role: CollaborationPermission): Promise<Capability<null>>;
  createRemoteTask(taskId: string, threadId: string, runtimeDescription: string): Promise<Capability<null>>;
  createApproval(approvalId: string, threadId: string, summary: string): Promise<Capability<null>>;
  resolveApproval(approvalId: string, decision: 'approved' | 'rejected'): Promise<Capability<null>>;
  subscribe(listener: () => void): () => void;
  getSnapshot(): CollaborationSnapshot;
}
