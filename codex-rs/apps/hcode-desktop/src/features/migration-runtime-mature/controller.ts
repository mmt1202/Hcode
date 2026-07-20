import type {
  MigrationBuildFeedbackInput, MigrationPatchBridge, MigrationPatchCandidate, MigrationPatchReason,
  MigrationPaths, MigrationRuntimeController, MigrationRuntimeMethods,
} from './types';

const unavailableReason = 'Patch/approval bridge 未注入；候选仅可预览，绝不会直接写入工程。';

export function isSafePatchTargetPath(path: string): boolean {
  const normalized = path.trim().split('\\').join('/');
  if (!normalized || normalized.startsWith('/') || /^[a-zA-Z]:\//.test(normalized)) return false;
  return !normalized.split('/').some((segment) => segment === '..' || segment === '');
}

export function createMigrationRuntimeController({
  methods,
  patchBridge,
}: {
  methods: MigrationRuntimeMethods;
  patchBridge?: MigrationPatchBridge;
}): MigrationRuntimeController {
  return {
    patchAvailability: patchBridge ? { availability: 'available' } : { availability: 'unavailable', reason: unavailableReason },
    plan: (paths: MigrationPaths) => methods.hcodeMigrationPlan(paths),
    generate: (paths: MigrationPaths) => methods.hcodeMigrationGenerate(paths),
    analyzeBuildFeedback: (input: MigrationBuildFeedbackInput) => methods.hcodeMigrationBuildFeedback(input),
    async submitPatchCandidates(targetProject: string, candidates: MigrationPatchCandidate[], reason: MigrationPatchReason) {
      if (!patchBridge) return { availability: 'unavailable', message: unavailableReason };
      if (!targetProject.trim()) return { availability: 'unavailable', message: '未提供目标工程路径，无法创建审批请求。' };
      if (!candidates.length) return { availability: 'unavailable', message: '没有可提交的 Patch 候选。' };
      const unsafe = candidates.find((candidate) => !isSafePatchTargetPath(candidate.targetPath));
      if (unsafe) {
        return { availability: 'unavailable', message: `拒绝不安全目标路径：${unsafe.targetPath}` };
      }
      const response = await patchBridge.submit({ targetProject: targetProject.trim(), candidates, reason });
      return { availability: 'available', requestId: response.requestId, status: response.status };
    },
  };
}
