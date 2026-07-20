import type { CommandExecutionRequestApprovalResponse } from '@generated/app-server/v2/CommandExecutionRequestApprovalResponse';
import type { FileChangeRequestApprovalResponse } from '@generated/app-server/v2/FileChangeRequestApprovalResponse';
import type { PermissionsRequestApprovalResponse } from '@generated/app-server/v2/PermissionsRequestApprovalResponse';
import type { RequestPermissionProfile } from '@generated/app-server/v2/RequestPermissionProfile';

export type ApprovalAction = 'approve' | 'approveForSession' | 'deny';

export function approvalRequestKey(itemId: string, approvalId?: string | null): string {
  return approvalId ? `${itemId}:${approvalId}` : itemId;
}

export function commandApprovalResponse(
  action: ApprovalAction,
): CommandExecutionRequestApprovalResponse {
  return {
    decision: action === 'approve'
      ? 'accept'
      : action === 'approveForSession'
        ? 'acceptForSession'
        : 'decline',
  };
}

export function fileChangeApprovalResponse(
  action: ApprovalAction,
): FileChangeRequestApprovalResponse {
  return {
    decision: action === 'approve'
      ? 'accept'
      : action === 'approveForSession'
        ? 'acceptForSession'
        : 'decline',
  };
}

export function permissionApprovalResponse(
  action: ApprovalAction,
  requested: RequestPermissionProfile,
): PermissionsRequestApprovalResponse {
  if (action === 'deny') {
    return { permissions: {}, scope: 'turn' };
  }

  return {
    permissions: {
      ...(requested.network ? { network: requested.network } : {}),
      ...(requested.fileSystem ? { fileSystem: requested.fileSystem } : {}),
    },
    scope: action === 'approveForSession' ? 'session' : 'turn',
  };
}
