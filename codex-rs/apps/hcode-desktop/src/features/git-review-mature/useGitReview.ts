import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { normalizeRuntimeError, unsupportedCapabilityError } from './controller';
import type {
  GitBranchSwitchInput,
  GitCapability,
  GitCommitInput,
  GitConflictResolutionInput,
  GitDiffFile,
  GitLineCommentInput,
  GitOperation,
  GitRepositoryState,
  GitReviewController,
  GitReviewSnapshot,
  GitReviewSubmission,
  GitRuntimeError,
} from './types';

export function useGitReview(controller: GitReviewController, initialRepositoryId?: string) {
  const [snapshot, setSnapshot] = useState<GitReviewSnapshot | null>(null);
  const [repositoryId, setRepositoryId] = useState<string | null>(initialRepositoryId ?? null);
  const [fileId, setFileId] = useState<string | null>(null);
  const [diff, setDiff] = useState<GitDiffFile | null>(null);
  const [operation, setOperation] = useState<GitOperation | null>('loading');
  const [error, setError] = useState<GitRuntimeError | null>(null);
  const loadSequence = useRef(0);

  const applySnapshot = useCallback((next: GitReviewSnapshot) => {
    setSnapshot(next);
    setRepositoryId((current) => {
      if (current && next.repositories.some((repository) => repository.id === current)) return current;
      if (initialRepositoryId && next.repositories.some((repository) => repository.id === initialRepositoryId)) return initialRepositoryId;
      return next.activeRepositoryId ?? next.repositories[0]?.id ?? null;
    });
  }, [initialRepositoryId]);

  useEffect(() => {
    const abortController = new AbortController();
    setOperation('loading');
    setError(null);
    controller.load(abortController.signal).then(applySnapshot).catch((cause) => {
      if (!abortController.signal.aborted) setError(normalizeRuntimeError(cause, '无法加载 Git 工作台'));
    }).finally(() => {
      if (!abortController.signal.aborted) setOperation(null);
    });
    return () => abortController.abort();
  }, [applySnapshot, controller]);

  const repository = useMemo<GitRepositoryState | null>(() => {
    return snapshot?.repositories.find((candidate) => candidate.id === repositoryId) ?? null;
  }, [repositoryId, snapshot]);

  useEffect(() => {
    setFileId((current) => {
      if (current && repository?.changes.some((change) => change.id === current)) return current;
      return repository?.changes[0]?.id ?? null;
    });
  }, [repository]);

  useEffect(() => {
    if (!repository || !fileId) {
      setDiff(null);
      return;
    }
    const sequence = ++loadSequence.current;
    const abortController = new AbortController();
    setOperation('loadingDiff');
    setError(null);
    controller.loadDiff(repository.id, fileId, abortController.signal).then((next) => {
      if (sequence === loadSequence.current) setDiff(next);
    }).catch((cause) => {
      if (!abortController.signal.aborted && sequence === loadSequence.current) {
        setDiff(null);
        setError(normalizeRuntimeError(cause, '无法加载文件差异'));
      }
    }).finally(() => {
      if (!abortController.signal.aborted && sequence === loadSequence.current) setOperation(null);
    });
    return () => abortController.abort();
  }, [controller, fileId, repository]);

  const run = useCallback(async (kind: GitOperation, capability: GitCapability, action: (() => Promise<GitReviewSnapshot>) | undefined, title: string) => {
    if (!controller.capabilities[capability] || !action) {
      setError(unsupportedCapabilityError(capability));
      return false;
    }
    setOperation(kind);
    setError(null);
    try {
      applySnapshot(await action());
      return true;
    } catch (cause) {
      setError(normalizeRuntimeError(cause, title));
      return false;
    } finally {
      setOperation(null);
    }
  }, [applySnapshot, controller.capabilities]);

  const refresh = useCallback(() => run('refreshing', 'refresh', controller.refresh ? () => controller.refresh!() : undefined, '刷新仓库状态失败'), [controller, run]);
  const stageFiles = useCallback((ids: string[]) => repository && run('staging', 'stage', controller.stageFiles ? () => controller.stageFiles!(repository.id, ids) : undefined, '暂存文件失败'), [controller, repository, run]);
  const unstageFiles = useCallback((ids: string[]) => repository && run('staging', 'stage', controller.unstageFiles ? () => controller.unstageFiles!(repository.id, ids) : undefined, '取消暂存失败'), [controller, repository, run]);
  const commit = useCallback((input: GitCommitInput) => repository && run('committing', 'commit', controller.commit ? () => controller.commit!(repository.id, input) : undefined, '创建提交失败'), [controller, repository, run]);
  const switchBranch = useCallback((input: GitBranchSwitchInput) => repository && run('switchingBranch', 'branches', controller.switchBranch ? () => controller.switchBranch!(repository.id, input) : undefined, '切换分支失败'), [controller, repository, run]);
  const submitReview = useCallback((input: GitReviewSubmission) => repository && snapshot?.pullRequest && run('submittingReview', 'review', controller.submitReview ? () => controller.submitReview!(repository.id, snapshot.pullRequest!.id, input) : undefined, '提交审查失败'), [controller, repository, run, snapshot?.pullRequest]);
  const saveLineComment = useCallback((input: GitLineCommentInput) => repository && snapshot?.pullRequest && run('savingComment', 'lineComments', controller.saveLineComment ? () => controller.saveLineComment!(repository.id, snapshot.pullRequest!.id, input) : undefined, '保存逐行评论失败'), [controller, repository, run, snapshot?.pullRequest]);
  const resolveConflict = useCallback((input: GitConflictResolutionInput) => repository && run('resolvingConflict', 'conflictResolution', controller.resolveConflict ? () => controller.resolveConflict!(repository.id, input) : undefined, '解决冲突失败'), [controller, repository, run]);

  return {
    snapshot,
    repository,
    repositoryId,
    setRepositoryId,
    fileId,
    setFileId,
    diff,
    operation,
    error,
    setError,
    refresh,
    stageFiles,
    unstageFiles,
    commit,
    switchBranch,
    submitReview,
    saveLineComment,
    resolveConflict,
  };
}

