import { describe, expect, it, vi } from 'vitest';

import { CollaborationRuntimeRpcController } from './controller';

const snapshot = {
  available: true,
  rejection: null,
  team: {
    id: 'team-1',
    name: 'HCode Core',
    enterpriseRuntimeEnabled: true,
    createdAt: 100,
    updatedAt: 100,
  },
  members: [{ id: 'team-1:owner', actorId: 'owner', role: 'owner', createdAt: 100 }],
  remoteTasks: [],
  approvals: [],
  audit: [],
};

describe('CollaborationRuntimeRpcController', () => {
  it('maps the six collaboration operations to their exact v2 methods', async () => {
    const request = vi.fn(async () => snapshot);
    const controller = new CollaborationRuntimeRpcController(request, {
      teamId: 'team-1',
      actorId: 'owner',
    });

    await controller.refresh();
    await controller.createTeam('HCode Core', true);
    await controller.addMember('reviewer', 'approver');
    await controller.createRemoteTask('task-1', 'thread-1', 'Review through Codex Runtime');
    await controller.createApproval('approval-1', 'thread-1', 'Approve the existing runtime action');
    await controller.resolveApproval('approval-1', 'approved');

    expect(request.mock.calls.map(([method]) => method)).toEqual([
      'hcodeCollaboration/read',
      'hcodeCollaboration/team/create',
      'hcodeCollaboration/member/add',
      'hcodeCollaboration/remoteTask/create',
      'hcodeCollaboration/approval/create',
      'hcodeCollaboration/approval/resolve',
    ]);
    expect(request.mock.calls[3]?.[1]).toMatchObject({
      taskId: 'task-1',
      threadId: 'thread-1',
      runtimeDescription: 'Review through Codex Runtime',
    });
  });

  it('keeps an enterprise disabled snapshot visible with a stable rejection', async () => {
    const request = vi.fn(async () => ({
      ...snapshot,
      team: { ...snapshot.team, enterpriseRuntimeEnabled: false },
      rejection: {
        code: 'enterpriseRuntimeDisabled',
        message: 'enterprise collaboration runtime is disabled for this team',
        retryable: false,
      },
    }));
    const controller = new CollaborationRuntimeRpcController(request, {
      teamId: 'team-1',
      actorId: 'owner',
    });

    const result = await controller.createRemoteTask('task-1', 'thread-1', 'Do not execute');

    expect(result.availability).toBe('enterprise-runtime-required');
    expect(controller.getSnapshot().team?.id).toBe('team-1');
    expect(controller.getSnapshot().rejection?.code).toBe('enterpriseRuntimeDisabled');
    expect(controller.getSnapshot().remoteTasks).toEqual([]);
  });

  it('never exposes secrets and never treats runtimeRequired as an executor connection', async () => {
    const request = vi.fn(async () => ({
      ...snapshot,
      remoteTasks: [{
        id: 'task-1',
        threadId: 'thread-1',
        requestedBy: 'owner',
        runtimeDescription: 'Continue with existing runtime',
        status: 'runtimeRequired',
        createdAt: 101,
        updatedAt: 101,
        secret: 'must-not-enter-ui',
      }],
    }));
    const controller = new CollaborationRuntimeRpcController(request, {
      teamId: 'team-1',
      actorId: 'owner',
    });

    await controller.refresh();
    const serialized = JSON.stringify(controller.getSnapshot());

    expect(serialized).not.toContain('must-not-enter-ui');
    expect(controller.getSnapshot().remoteTasks[0]?.status).toBe('runtimeRequired');
    expect(controller.getSnapshot().remoteTasks[0]?.runtimeBoundary).toContain('Codex Runtime');
  });
});
