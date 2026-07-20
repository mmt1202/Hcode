import type {
  Capability,
  CollaborationAuditEvent,
  CollaborationIdentity,
  CollaborationMember,
  CollaborationPermission,
  CollaborationRejection,
  CollaborationRejectionCode,
  CollaborationRemoteTask,
  CollaborationRequest,
  CollaborationRuntimeApi,
  CollaborationRuntimeController,
  CollaborationSnapshot,
  CollaborationTeam,
  SharedApproval,
} from './types';

type UnknownRecord = Record<string, unknown>;
const RUNTIME_BOUNDARY = '等待现有 Codex Runtime 接管；桌面端不会创建 Agent、执行器或远端连接。';

const record = (value: unknown): UnknownRecord => typeof value === 'object' && value !== null ? value as UnknownRecord : {};
const records = (value: unknown): UnknownRecord[] => Array.isArray(value) ? value.map(record) : [];
const text = (value: unknown, fallback = ''): string => typeof value === 'string' ? value : fallback;
const number = (value: unknown): number => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const messageFrom = (error: unknown): string => error instanceof Error ? error.message : String(error);
const permission = (value: unknown): CollaborationPermission => {
  const candidate = text(value);
  return candidate === 'owner' || candidate === 'maintainer' || candidate === 'contributor' || candidate === 'viewer' || candidate === 'approver'
    ? candidate
    : 'viewer';
};

const emptySnapshot = (identity: CollaborationIdentity): CollaborationSnapshot => ({
  phase: 'idle',
  identity,
  available: false,
  rejection: null,
  team: null,
  members: [],
  remoteTasks: [],
  approvals: [],
  audit: [],
  error: null,
  updatedAt: null,
});

function rejectionFrom(value: unknown): CollaborationRejection | null {
  const item = record(value);
  const code = text(item.code) as CollaborationRejectionCode;
  if (!['teamNotFound', 'memberNotFound', 'permissionDenied', 'enterpriseRuntimeDisabled', 'invalidInput'].includes(code)) return null;
  return { code, message: text(item.message, code), retryable: item.retryable === true };
}

function snapshotFrom(value: unknown, identity: CollaborationIdentity): CollaborationSnapshot {
  const response = record(value);
  const teamValue = record(response.team);
  const team: CollaborationTeam | null = response.team && text(teamValue.id) ? {
    id: text(teamValue.id),
    name: text(teamValue.name, text(teamValue.id)),
    enterpriseRuntimeEnabled: teamValue.enterpriseRuntimeEnabled === true,
    createdAt: number(teamValue.createdAt),
    updatedAt: number(teamValue.updatedAt),
  } : null;
  const members: CollaborationMember[] = records(response.members).map((item) => ({
    id: text(item.id),
    actorId: text(item.actorId),
    role: permission(item.role),
    createdAt: number(item.createdAt),
  }));
  const remoteTasks: CollaborationRemoteTask[] = records(response.remoteTasks).map((item) => ({
    id: text(item.id),
    threadId: text(item.threadId),
    requestedBy: text(item.requestedBy),
    runtimeDescription: text(item.runtimeDescription),
    status: 'runtimeRequired',
    runtimeBoundary: RUNTIME_BOUNDARY,
    createdAt: number(item.createdAt),
    updatedAt: number(item.updatedAt),
  }));
  const approvals: SharedApproval[] = records(response.approvals).map((item) => ({
    id: text(item.id),
    threadId: text(item.threadId),
    requestedBy: text(item.requestedBy),
    summary: text(item.summary),
    status: item.status === 'approved' || item.status === 'rejected' ? item.status : 'pending',
    resolvedBy: typeof item.resolvedBy === 'string' ? item.resolvedBy : null,
    createdAt: number(item.createdAt),
    updatedAt: number(item.updatedAt),
  }));
  const audit: CollaborationAuditEvent[] = records(response.audit).map((item) => ({
    id: text(item.id),
    actorId: text(item.actorId),
    action: text(item.action),
    targetId: text(item.targetId),
    occurredAt: number(item.occurredAt),
  }));
  return {
    phase: 'ready',
    identity,
    available: response.available === true,
    rejection: rejectionFrom(response.rejection),
    team,
    members,
    remoteTasks,
    approvals,
    audit,
    error: null,
    updatedAt: Date.now(),
  };
}

export class CollaborationRuntimeRpcController implements CollaborationRuntimeController {
  private snapshot: CollaborationSnapshot;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly request: CollaborationRequest,
    identity: CollaborationIdentity,
    private readonly resumeThread?: (threadId: string) => Promise<void>,
  ) {
    this.snapshot = emptySnapshot(identity);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): CollaborationSnapshot => this.snapshot;

  async refresh(): Promise<void> {
    if (!this.snapshot.identity.teamId.trim() || !this.snapshot.identity.actorId.trim()) return;
    this.update({ ...this.snapshot, phase: 'loading', error: null });
    try {
      const response = await this.request('hcodeCollaboration/read', this.identityParams());
      this.update(snapshotFrom(response, this.snapshot.identity));
    } catch (error) {
      this.update({ ...this.snapshot, phase: 'error', error: messageFrom(error) });
    }
  }

  async setIdentity(identity: CollaborationIdentity): Promise<void> {
    this.update(emptySnapshot({ teamId: identity.teamId.trim(), actorId: identity.actorId.trim() }));
    await this.refresh();
  }

  async openThread(threadId: string): Promise<void> {
    if (this.resumeThread) await this.resumeThread(threadId);
  }

  createTeam(name: string, enterpriseRuntimeEnabled: boolean): Promise<Capability<null>> {
    return this.mutate('hcodeCollaboration/team/create', {
      ...this.identityParams(),
      name: name.trim(),
      enterpriseRuntimeEnabled,
      now: nowSeconds(),
    });
  }

  addMember(memberActorId: string, role: CollaborationPermission): Promise<Capability<null>> {
    return this.mutate('hcodeCollaboration/member/add', {
      ...this.identityParams(),
      memberActorId: memberActorId.trim(),
      role,
      now: nowSeconds(),
    });
  }

  createRemoteTask(taskId: string, threadId: string, runtimeDescription: string): Promise<Capability<null>> {
    return this.mutate('hcodeCollaboration/remoteTask/create', {
      ...this.identityParams(),
      taskId: taskId.trim(),
      threadId: threadId.trim(),
      runtimeDescription: runtimeDescription.trim(),
      now: nowSeconds(),
    });
  }

  createApproval(approvalId: string, threadId: string, summary: string): Promise<Capability<null>> {
    return this.mutate('hcodeCollaboration/approval/create', {
      ...this.identityParams(),
      approvalId: approvalId.trim(),
      threadId: threadId.trim(),
      summary: summary.trim(),
      now: nowSeconds(),
    });
  }

  resolveApproval(approvalId: string, decision: 'approved' | 'rejected'): Promise<Capability<null>> {
    return this.mutate('hcodeCollaboration/approval/resolve', {
      ...this.identityParams(),
      approvalId,
      approved: decision === 'approved',
      now: nowSeconds(),
    });
  }

  private async mutate(method: string, params: Record<string, unknown>): Promise<Capability<null>> {
    try {
      const response = snapshotFrom(await this.request(method, params), this.snapshot.identity);
      this.update(response);
      if (response.rejection) return capabilityFromRejection(response.rejection);
      return { availability: 'available', value: null };
    } catch (error) {
      const reason = messageFrom(error);
      this.update({ ...this.snapshot, phase: 'error', error: reason });
      return { availability: 'error', reason };
    }
  }

  private identityParams(): Record<string, unknown> {
    return { teamId: this.snapshot.identity.teamId, actorId: this.snapshot.identity.actorId };
  }

  private update(snapshot: CollaborationSnapshot): void {
    this.snapshot = snapshot;
    this.listeners.forEach((listener) => listener());
  }
}

function capabilityFromRejection(rejection: CollaborationRejection): Capability<null> {
  return {
    availability: rejection.code === 'enterpriseRuntimeDisabled' ? 'enterprise-runtime-required' : 'unavailable',
    reason: rejection.message,
  };
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

export function createCollaborationRuntimeController(
  api: CollaborationRuntimeApi | { request: CollaborationRequest; identity: CollaborationIdentity; resumeThread?: (threadId: string) => Promise<void> },
): CollaborationRuntimeController {
  if ('request' in api) return new CollaborationRuntimeRpcController(api.request, api.identity, api.resumeThread);
  const request: CollaborationRequest = async (method, params) => {
    if (method === 'hcodeCollaboration/read') return api.readSnapshot();
    if (method === 'hcodeCollaboration/approval/resolve' && api.resolveApproval) {
      await api.resolveApproval(text(params.approvalId), params.approved === true ? 'approved' : 'rejected');
      return api.readSnapshot();
    }
    throw new Error(`当前挂载器未注入 ${method} RPC`);
  };
  return new CollaborationRuntimeRpcController(request, { teamId: '', actorId: '' }, api.resumeThread);
}
