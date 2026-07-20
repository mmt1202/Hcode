import { useMemo, useState } from 'react';
import { CheckIcon, CommentIcon, ExternalIcon, PullRequestIcon, WarningIcon } from './icons';
import type { GitReviewCapabilities, GitReviewSubmission, PullRequestSummary, ReviewDisposition } from './types';

interface ReviewPanelProps {
  pullRequest: PullRequestSummary | null | undefined;
  capabilities: GitReviewCapabilities;
  busy?: boolean;
  onSubmit(input: GitReviewSubmission): Promise<unknown> | unknown;
  onOpenExternal?(url: string): void;
  onUnsupported(capability: 'review' | 'openExternal'): void;
}

const DISPOSITIONS: Array<{ id: ReviewDisposition; label: string; description: string }> = [
  { id: 'comment', label: '仅评论', description: '提交反馈，不改变审查状态' },
  { id: 'approve', label: '批准', description: '确认变更可以合并' },
  { id: 'requestChanges', label: '请求修改', description: '阻止合并并要求处理问题' },
];

function stateLabel(state: PullRequestSummary['state']) {
  return state === 'open' ? '开放' : state === 'draft' ? '草稿' : state === 'merged' ? '已合并' : '已关闭';
}

export function ReviewPanel({ pullRequest, capabilities, busy, onSubmit, onOpenExternal, onUnsupported }: ReviewPanelProps) {
  const [disposition, setDisposition] = useState<ReviewDisposition>('comment');
  const [summary, setSummary] = useState('');
  const [expanded, setExpanded] = useState(true);
  const unresolved = useMemo(() => pullRequest?.comments.filter((comment) => !comment.resolved) ?? [], [pullRequest?.comments]);

  if (!capabilities.pullRequest) return <aside className="grm-review"><div className="grm-panel-title"><PullRequestIcon />代码审查</div><div className="grm-empty"><WarningIcon /><strong>当前 Runtime 不支持 Pull Request</strong><span>接入对应 Provider 后才能读取审查摘要和评论。</span></div></aside>;
  if (!pullRequest) return <aside className="grm-review"><div className="grm-panel-title"><PullRequestIcon />代码审查</div><div className="grm-empty"><PullRequestIcon /><strong>没有关联的 Pull Request</strong><span>当前 Runtime 没有返回此分支的 PR 信息。</span></div></aside>;

  const submit = async () => {
    if (!capabilities.review) return onUnsupported('review');
    await onSubmit({ disposition, summary: summary.trim() || undefined, comments: [] });
    setSummary('');
  };

  return <aside className="grm-review" aria-label="Pull Request 审查">
    <div className="grm-panel-title"><PullRequestIcon />代码审查<span className="grm-pr-state" data-state={pullRequest.state}>{stateLabel(pullRequest.state)}</span></div>
    <section className="grm-pr-summary">
      <header><span>#{pullRequest.number ?? pullRequest.id}</span><button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? '收起' : '详情'}</button></header>
      <h2>{pullRequest.title}</h2>
      <div className="grm-pr-branches"><span>{pullRequest.sourceBranch}</span><b>→</b><span>{pullRequest.targetBranch}</span></div>
      {expanded && pullRequest.description ? <p>{pullRequest.description}</p> : null}
      <div className="grm-pr-stats"><span>{pullRequest.changedFiles} 文件</span><i>+{pullRequest.additions}</i><b>−{pullRequest.deletions}</b></div>
      {pullRequest.checks ? <div className="grm-checks"><span><CheckIcon />检查</span><strong>{pullRequest.checks.passed}/{pullRequest.checks.total} 通过</strong>{pullRequest.checks.failed ? <em>{pullRequest.checks.failed} 失败</em> : pullRequest.checks.pending ? <small>{pullRequest.checks.pending} 进行中</small> : null}</div> : null}
      {pullRequest.url ? <button type="button" className="grm-link-button" onClick={() => capabilities.openExternal && onOpenExternal ? onOpenExternal(pullRequest.url!) : onUnsupported('openExternal')}><ExternalIcon />在 Provider 中打开</button> : null}
    </section>

    <section className="grm-review-comments">
      <header><strong><CommentIcon />评论</strong><span>{unresolved.length} 个未解决</span></header>
      <div>{pullRequest.comments.length ? pullRequest.comments.map((comment) => <article key={comment.id} data-resolved={comment.resolved || undefined}>
        <header><span className="grm-avatar">{comment.author.name.slice(0, 1).toLocaleUpperCase()}</span><strong>{comment.author.name}</strong><time>{new Date(comment.createdAt * 1000).toLocaleDateString()}</time></header>
        <small>{comment.path}:{comment.line}</small><p>{comment.body}</p>{comment.resolved ? <em><CheckIcon />已解决</em> : null}
      </article>) : <div className="grm-mini-empty">还没有审查评论</div>}</div>
    </section>

    <form className="grm-review-form" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <label>审查摘要<textarea rows={4} value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="总结问题、风险或建议…" /></label>
      <div className="grm-dispositions">{DISPOSITIONS.map((option) => <label key={option.id} data-active={disposition === option.id || undefined}><input type="radio" name="review-disposition" value={option.id} checked={disposition === option.id} onChange={() => setDisposition(option.id)} /><span><strong>{option.label}</strong><small>{option.description}</small></span></label>)}</div>
      <button type="submit" className="grm-primary" disabled={busy || pullRequest.state !== 'open'}>{busy ? '提交中…' : '提交审查'}</button>
      {!capabilities.review ? <div className="grm-capability-note"><WarningIcon />当前 Runtime 不支持提交审查</div> : null}
    </form>
  </aside>;
}

