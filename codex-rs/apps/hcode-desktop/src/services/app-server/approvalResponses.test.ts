import { describe, expect, it } from 'vitest';
import {
  approvalRequestKey,
  commandApprovalResponse,
  fileChangeApprovalResponse,
  permissionApprovalResponse,
} from './approvalResponses';

describe('approval response mapping', () => {
  it('keeps multiple command approval callbacks for one item distinct', () => {
    expect(approvalRequestKey('item-1', 'approval-1')).toBe('item-1:approval-1');
    expect(approvalRequestKey('item-1', null)).toBe('item-1');
  });

  it('maps desktop approval actions to command execution protocol decisions', () => {
    expect(commandApprovalResponse('approve')).toEqual({ decision: 'accept' });
    expect(commandApprovalResponse('approveForSession')).toEqual({ decision: 'acceptForSession' });
    expect(commandApprovalResponse('deny')).toEqual({ decision: 'decline' });
  });

  it('maps desktop approval actions to file change protocol decisions', () => {
    expect(fileChangeApprovalResponse('approve')).toEqual({ decision: 'accept' });
    expect(fileChangeApprovalResponse('approveForSession')).toEqual({ decision: 'acceptForSession' });
    expect(fileChangeApprovalResponse('deny')).toEqual({ decision: 'decline' });
  });

  it('grants only the requested permissions and denies with an empty profile', () => {
    const requested = {
      network: { enabled: true },
      fileSystem: {
        read: ['D:/Hcode'],
        write: ['D:/Hcode'],
        entries: [],
      },
    };

    expect(permissionApprovalResponse('approve', requested)).toEqual({
      permissions: {
        network: { enabled: true },
        fileSystem: requested.fileSystem,
      },
      scope: 'turn',
    });
    expect(permissionApprovalResponse('approveForSession', requested)).toEqual({
      permissions: {
        network: { enabled: true },
        fileSystem: requested.fileSystem,
      },
      scope: 'session',
    });
    expect(permissionApprovalResponse('deny', requested)).toEqual({
      permissions: {},
      scope: 'turn',
    });
  });
});
