import { useEffect, useMemo, useState } from 'react';
import { unsupportedCapabilityError } from './controller';
import { ChangesPanel } from './ChangesPanel';
import { CloseIcon, CommitIcon, RefreshIcon, WarningIcon } from './icons';
import { RepositorySidebar } from './RepositorySidebar';
import { ReviewPanel } from './ReviewPanel';
import { StructuredDiff } from './StructuredDiff';
import { useGitReview } from './useGitReview';
import type { GitCapability, GitChangeFile, GitReviewWorkbenchProps } from './types';
import './git-review-mature.css';

const OPERATION_LABELS = {
  loading: '加载仓库',
  refreshing: '刷新状态',
  loadingDiff: '读取差异',
  staging: '更新暂存区',
  committing: '创建提交',
  switchingBranch: '切换分支',
  submittingReview: '提交审查',
  savingComment: '保存评论',
  resolvingConflict: '解决冲突',
};

export function GitReviewWorkbench({ controller, initialRepositoryId, className, onClose }: GitReviewWorkbenchProps) {
  const model = useGitReview(controller, initialRepositoryId);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());
  const [reviewOpen, setReviewOpen] = useState(true);
  const selectedFile = useMemo(() => model.repository?.changes.find((file) => file.id === model.fileId), [model.fileId, model.repository?.changes]);

  useEffect(() => setSelectedFileIds(new Set()), [model.repositoryId]);

  const toggleFile = (id: string) => setSelectedFileIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const selectArea = (files: GitChangeFile[]) => setSelectedFileIds((current) => {
    const next = new Set(current);
    if (files.every((file) => next.has(file.id))) files.forEach((file) => next.delete(file.id));
    else files.forEach((file) => next.add(file.id));
    return next;
  });
  const unsupported = (capability: GitCapability) => model.setError(unsupportedCapabilityError(capability));

  const classes = ['grm-workbench', className].filter(Boolean).join(' ');
  if (model.operation === 'loading' && !model.snapshot) return <section className={classes}><div className="grm-loading"><div className="grm-spinner"/><strong>正在读取 Git 仓库</strong><span>等待 HCode Runtime 返回真实状态…</span></div></section>;
  if (!model.snapshot?.repositories.length) return <section className={classes}>
    <header className="grm-topbar"><div><CommitIcon /><strong>Git 与代码审查</strong></div>{onClose ? <button type="button" onClick={onClose} aria-label="关闭"><CloseIcon /></button> : null}</header>
    {model.error ? <ErrorBanner error={model.error} onDismiss={() => model.setError(null)} /> : null}
    <div className="grm-empty grm-empty--page"><CommitIcon /><strong>没有可用的 Git 仓库</strong><span>当前项目不是 Git 仓库，或 Runtime 尚未返回仓库状态。</span></div>
  </section>;

  return <section className={classes} data-review-open={reviewOpen || undefined}>
    <header className="grm-topbar">
      <div><CommitIcon /><strong>Git 与代码审查</strong><span>{model.snapshot.repositories.length} 个仓库</span></div>
      <div>
        {model.operation ? <span className="grm-operation"><i />{OPERATION_LABELS[model.operation]}</span> : <span className="grm-synced">已同步 · {new Date(model.snapshot.capturedAt * 1000).toLocaleTimeString()}</span>}
        <button type="button" onClick={() => controller.capabilities.refresh ? void model.refresh() : unsupported('refresh')} disabled={Boolean(model.operation)} title="刷新仓库状态"><RefreshIcon /></button>
        <button type="button" data-active={reviewOpen || undefined} onClick={() => setReviewOpen((value) => !value)} title="切换审查面板">审查</button>
        {onClose ? <button type="button" onClick={onClose} aria-label="关闭 Git 工作台"><CloseIcon /></button> : null}
      </div>
    </header>

    {model.error ? <ErrorBanner error={model.error} onDismiss={() => model.setError(null)} /> : null}
    {model.repository?.error ? <ErrorBanner error={model.repository.error} /> : null}

    <div className="grm-layout">
      <RepositorySidebar repositories={model.snapshot.repositories} activeId={model.repositoryId} pullRequestNumber={model.snapshot.pullRequest?.number} onSelect={model.setRepositoryId} />
      {model.repository ? <ChangesPanel
        repository={model.repository}
        capabilities={controller.capabilities}
        activeFileId={model.fileId}
        selectedFileIds={selectedFileIds}
        busy={Boolean(model.operation && model.operation !== 'loadingDiff')}
        onSelectFile={model.setFileId}
        onToggleFile={toggleFile}
        onSelectArea={selectArea}
        onStage={(ids) => model.stageFiles(ids)}
        onUnstage={(ids) => model.unstageFiles(ids)}
        onCommit={(input) => model.commit(input)}
        onSwitchBranch={(input) => model.switchBranch(input)}
        onUnsupported={unsupported}
      /> : null}
      <StructuredDiff
        diff={model.diff}
        file={selectedFile}
        comments={model.snapshot.pullRequest?.comments ?? []}
        capabilities={controller.capabilities}
        loading={model.operation === 'loadingDiff'}
        onSaveComment={(input) => model.saveLineComment(input)}
        onResolveConflict={(input) => model.resolveConflict(input)}
        onUnsupported={unsupported}
      />
      {reviewOpen ? <ReviewPanel
        pullRequest={model.snapshot.pullRequest}
        capabilities={controller.capabilities}
        busy={model.operation === 'submittingReview'}
        onSubmit={(input) => model.submitReview(input)}
        onOpenExternal={(url) => controller.openExternal?.(url)}
        onUnsupported={unsupported}
      /> : null}
    </div>
  </section>;
}

function ErrorBanner({ error, onDismiss }: { error: { title: string; message: string; details?: string; conflictedFiles?: string[] }; onDismiss?: () => void }) {
  return <div className="grm-error" role="alert"><WarningIcon /><div><strong>{error.title}</strong><span>{error.message}</span>{error.conflictedFiles?.length ? <small>{error.conflictedFiles.join(' · ')}</small> : null}<details>{error.details ? <><summary>Runtime 详情</summary><pre>{error.details}</pre></> : null}</details></div>{onDismiss ? <button type="button" onClick={onDismiss} aria-label="关闭错误"><CloseIcon /></button> : null}</div>;
}

