import { describe, expect, it, vi } from 'vitest';
import { createMigrationRuntimeController } from './controller';
import type { MigrationPatchCandidate, MigrationRuntimeMethods } from './types';

const candidate: MigrationPatchCandidate = {
  targetPath: 'entry/src/main/ets/pages/Index.ets',
  sourcePath: null,
  kind: 'createText',
  encoding: 'utf8',
  content: '@Entry\n@Component\nstruct Index {}',
  requirementIds: ['MIG-011'],
};

function methods(): MigrationRuntimeMethods {
  return {
    hcodeMigrationPlan: vi.fn(async () => ({
      sourceRoot: 'D:/source', targetProject: 'D:/target', sourceStack: 'android', riskLevel: 'high',
      pageMappingCount: 1, componentMappingCount: 1, routeMappingCount: 1, apiMappingCount: 1,
      stateMappingCount: 1, resourceMappingCount: 1, taskCount: 6, risks: ['nativePlatformApis'], summary: 'plan',
    })),
    hcodeMigrationGenerate: vi.fn(async () => ({
      patchCandidates: [candidate], patchCandidateCount: 1, files: [], fileCount: 0,
      platformCapabilities: [], buildCommands: [], buildStatus: 'notRun', visualComparisons: [],
      coverage: [], writesApplied: false,
    })),
    hcodeMigrationBuildFeedback: vi.fn(async () => ({
      stage: 'compile', exitCode: 1, succeeded: false, diagnostics: [], patchCandidates: [candidate],
      summary: 'failed', commandsExecuted: false, writesApplied: false,
    })),
  };
}

describe('migration runtime controller', () => {
  it('calls the three real migration RPC methods without changing their safety state', async () => {
    const rpc = methods();
    const controller = createMigrationRuntimeController({ methods: rpc });

    await controller.plan({ sourceRoot: 'D:/source', targetProject: 'D:/target' });
    const generation = await controller.generate({ sourceRoot: 'D:/source', targetProject: 'D:/target' });
    const feedback = await controller.analyzeBuildFeedback({
      sourceRoot: 'D:/source', targetProject: 'D:/target', stage: 'compile', exitCode: 1,
      stdout: '', stderr: 'ArkTS ERROR',
    });

    expect(rpc.hcodeMigrationPlan).toHaveBeenCalledOnce();
    expect(rpc.hcodeMigrationGenerate).toHaveBeenCalledOnce();
    expect(rpc.hcodeMigrationBuildFeedback).toHaveBeenCalledOnce();
    expect(generation.buildStatus).toBe('notRun');
    expect(generation.writesApplied).toBe(false);
    expect(feedback.succeeded).toBe(false);
    expect(feedback.commandsExecuted).toBe(false);
  });

  it('reports unavailable and never applies patches when no approval bridge is injected', async () => {
    const controller = createMigrationRuntimeController({ methods: methods() });

    const result = await controller.submitPatchCandidates('D:/target', [candidate], 'generation');

    expect(result).toEqual({ availability: 'unavailable', message: expect.stringContaining('Patch/approval bridge') });
  });

  it('rejects absolute and traversal candidate paths before invoking the approval bridge', async () => {
    const submit = vi.fn();
    const controller = createMigrationRuntimeController({ methods: methods(), patchBridge: { submit } });
    const unsafe = [
      { ...candidate, targetPath: 'C:/target/Index.ets' },
      { ...candidate, targetPath: '../outside/Index.ets' },
    ];

    const result = await controller.submitPatchCandidates('D:/target', unsafe, 'repair');

    expect(result.availability).toBe('unavailable');
    expect(submit).not.toHaveBeenCalled();
  });

  it('submits safe candidates to the injected approval bridge without claiming they were applied', async () => {
    const submit = vi.fn(async () => ({ requestId: 'approval-1', status: 'pending' as const }));
    const controller = createMigrationRuntimeController({ methods: methods(), patchBridge: { submit } });

    const result = await controller.submitPatchCandidates('D:/target', [candidate], 'generation');

    expect(submit).toHaveBeenCalledWith({ targetProject: 'D:/target', candidates: [candidate], reason: 'generation' });
    expect(result).toEqual({ availability: 'available', requestId: 'approval-1', status: 'pending' });
  });
});
