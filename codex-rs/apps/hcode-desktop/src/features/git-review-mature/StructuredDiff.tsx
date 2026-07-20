import { useMemo, useState } from 'react';
import { CheckIcon, CommentIcon, SplitIcon, UnifiedIcon, WarningIcon } from './icons';
import type { GitDiffFile, GitDiffLine, GitLineCommentInput, GitReviewCapabilities, GitReviewComment, GitChangeFile, GitConflictResolutionInput, GitDiffViewMode } from './types';

interface StructuredDiffProps {
  diff: GitDiffFile | null;
  file?: GitChangeFile;
  comments: GitReviewComment[];
  capabilities: GitReviewCapabilities;
  loading?: boolean;
  onSaveComment(input: GitLineCommentInput): Promise<unknown> | unknown;
  onResolveConflict(input: GitConflictResolutionInput): Promise<unknown> | unknown;
  onUnsupported(capability: 'lineComments' | 'conflictResolution'): void;
}

function lineSide(line: GitDiffLine) {
  return line.kind === 'deletion' ? 'old' as const : 'new' as const;
}

function InlineComment({ fileId, path, line, onCancel, onSave }: { fileId: string; path: string; line: GitDiffLine; onCancel(): void; onSave(input: GitLineCommentInput): Promise<unknown> | unknown }) {
  const [body, setBody] = useState('');
  const number = line.kind === 'deletion' ? line.oldLineNumber : line.newLineNumber;
  return <form className="grm-inline-comment" onSubmit={(event) => { event.preventDefault(); if (!number || !body.trim()) return; void Promise.resolve(onSave({ fileId, path, line: number, side: lineSide(line), body: body.trim() })).then(onCancel); }}>
    <textarea autoFocus rows={3} value={body} onChange={(event) => setBody(event.target.value)} placeholder={`评论 ${path}:${number ?? ''}`} />
    <footer><span>Markdown</span><button type="button" onClick={onCancel}>取消</button><button type="submit" className="grm-primary" disabled={!body.trim()}>添加评论</button></footer>
  </form>;
}

function ExistingComments({ comments }: { comments: GitReviewComment[] }) {
  if (!comments.length) return null;
  return <div className="grm-line-comments">{comments.map((comment) => <article key={comment.id} data-resolved={comment.resolved || undefined}>
    <header><strong>{comment.author.name}</strong><time>{new Date(comment.createdAt * 1000).toLocaleString()}</time>{comment.pending ? <em>待提交</em> : null}</header>
    <p>{comment.body}</p>
  </article>)}</div>;
}

function UnifiedHunk({ diff, comments, canComment, onComment, activeLine, setActiveLine }: { diff: GitDiffFile; comments: GitReviewComment[]; canComment: boolean; onComment: StructuredDiffProps['onSaveComment']; activeLine: string | null; setActiveLine(value: string | null): void }) {
  const path = diff.newPath ?? diff.oldPath ?? '';
  return <>{diff.hunks.map((hunk) => <section className="grm-hunk" key={hunk.id}>
    <header>{hunk.header}</header>
    {hunk.lines.map((line) => {
      const number = line.kind === 'deletion' ? line.oldLineNumber : line.newLineNumber;
      const lineComments = comments.filter((comment) => comment.fileId === diff.fileId && comment.line === number && comment.side === lineSide(line));
      return <div className="grm-diff-line-wrap" key={line.id}>
        <div className="grm-diff-line" data-kind={line.kind}>
          <button type="button" className="grm-line-comment-trigger" disabled={!canComment || line.kind === 'meta'} onClick={() => setActiveLine(activeLine === line.id ? null : line.id)} title={canComment ? '添加逐行评论' : '当前 Runtime 不支持逐行评论'}><CommentIcon /></button>
          <span>{line.oldLineNumber ?? ''}</span><span>{line.newLineNumber ?? ''}</span><code><i>{line.kind === 'addition' ? '+' : line.kind === 'deletion' ? '−' : ' '}</i>{line.content}</code>
        </div>
        <ExistingComments comments={lineComments} />
        {activeLine === line.id ? <InlineComment fileId={diff.fileId} path={path} line={line} onCancel={() => setActiveLine(null)} onSave={onComment} /> : null}
      </div>;
    })}
  </section>)}</>;
}

function SplitHunk({ diff }: { diff: GitDiffFile }) {
  return <>{diff.hunks.map((hunk) => {
    const deletions = hunk.lines.filter((line) => line.kind === 'deletion');
    const additions = hunk.lines.filter((line) => line.kind === 'addition');
    const context = hunk.lines.filter((line) => line.kind === 'context');
    const length = Math.max(deletions.length, additions.length);
    return <section className="grm-hunk grm-hunk--split" key={hunk.id}><header>{hunk.header}</header>
      {context.slice(0, 2).map((line) => <div className="grm-split-context" key={line.id}><span>{line.oldLineNumber ?? ''}</span><code>{line.content}</code></div>)}
      {Array.from({ length }, (_, index) => <div className="grm-split-row" key={`${hunk.id}-${index}`}>
        <div data-kind="deletion"><span>{deletions[index]?.oldLineNumber ?? ''}</span><code>{deletions[index] ? `−${deletions[index].content}` : ''}</code></div>
        <div data-kind="addition"><span>{additions[index]?.newLineNumber ?? ''}</span><code>{additions[index] ? `+${additions[index].content}` : ''}</code></div>
      </div>)}
    </section>;
  })}</>;
}

export function StructuredDiff({ diff, file, comments, capabilities, loading, onSaveComment, onResolveConflict, onUnsupported }: StructuredDiffProps) {
  const [viewMode, setViewMode] = useState<GitDiffViewMode>('unified');
  const [activeLine, setActiveLine] = useState<string | null>(null);
  const commentCount = useMemo(() => comments.filter((comment) => comment.fileId === diff?.fileId).length, [comments, diff?.fileId]);
  if (loading) return <main className="grm-diff grm-diff--loading"><div className="grm-spinner"/><span>正在读取差异…</span></main>;
  if (!diff) return <main className="grm-diff"><div className="grm-empty"><UnifiedIcon /><strong>选择一个变更文件</strong><span>结构化差异与逐行评论将在这里显示</span></div></main>;
  const path = diff.newPath ?? diff.oldPath ?? '未知文件';
  return <main className="grm-diff">
    <header className="grm-diff-header">
      <div><strong title={path}>{path}</strong>{diff.oldPath && diff.newPath && diff.oldPath !== diff.newPath ? <small>{diff.oldPath} → {diff.newPath}</small> : null}</div>
      <div className="grm-diff-header__stats"><i>+{diff.additions}</i><b>−{diff.deletions}</b>{commentCount ? <span><CommentIcon />{commentCount}</span> : null}</div>
      <div className="grm-segmented" aria-label="差异布局"><button type="button" data-active={viewMode === 'unified' || undefined} onClick={() => setViewMode('unified')} title="统一视图"><UnifiedIcon /></button><button type="button" data-active={viewMode === 'split' || undefined} onClick={() => setViewMode('split')} title="并排视图"><SplitIcon /></button></div>
    </header>
    {file?.area === 'conflicted' ? <section className="grm-conflict-banner"><WarningIcon /><div><strong>此文件存在合并冲突</strong><span>{file.conflictMessage ?? '选择解决策略后，Runtime 将重新读取仓库状态。'}</span></div><div><button type="button" onClick={() => capabilities.conflictResolution ? onResolveConflict({ fileId: file.id, strategy: 'ours' }) : onUnsupported('conflictResolution')}>采用当前分支</button><button type="button" onClick={() => capabilities.conflictResolution ? onResolveConflict({ fileId: file.id, strategy: 'theirs' }) : onUnsupported('conflictResolution')}>采用传入分支</button><button type="button" className="grm-primary" onClick={() => capabilities.conflictResolution ? onResolveConflict({ fileId: file.id, strategy: 'markResolved' }) : onUnsupported('conflictResolution')}><CheckIcon />标记已解决</button></div></section> : null}
    {!capabilities.lineComments ? <div className="grm-capability-strip"><WarningIcon />当前 Runtime 不支持逐行评论；差异仍可只读查看。</div> : null}
    <div className="grm-diff-scroll">
      {diff.binary ? <div className="grm-empty"><UnifiedIcon /><strong>二进制文件已变更</strong><span>Runtime 未提供可渲染的文本差异</span></div> : diff.tooLarge ? <div className="grm-empty"><WarningIcon /><strong>差异过大</strong><span>Runtime 为保护性能未返回完整差异</span></div> : viewMode === 'unified' ? <UnifiedHunk diff={diff} comments={comments} canComment={capabilities.lineComments} onComment={onSaveComment} activeLine={activeLine} setActiveLine={setActiveLine} /> : <SplitHunk diff={diff} />}
    </div>
  </main>;
}

