import { useState } from 'react';
import type { WorkspaceDiff, WorkspaceToolsController, WorkspaceToolsState } from './types';

function DiffFile({ diff, selected, controller }: { diff: WorkspaceDiff; selected: boolean; controller: WorkspaceToolsController }) {
  const [expanded, setExpanded] = useState(true);
  const path = diff.newPath ?? diff.oldPath ?? '未知文件';
  return (
    <article className="workspace-tools__diff" data-selected={selected || undefined}>
      <header>
        <button type="button" className="workspace-tools__disclosure" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? '⌄' : '›'}</button>
        <button type="button" className="workspace-tools__diff-path" onClick={() => controller.selectChange(diff.id)} title={path}>{path}</button>
        <span className="workspace-tools__diff-stat workspace-tools__diff-stat--add">+{diff.additions}</span>
        <span className="workspace-tools__diff-stat workspace-tools__diff-stat--del">−{diff.deletions}</span>
        {controller.openChangePreview && <button type="button" className="workspace-tools__icon-button" onClick={() => controller.openChangePreview?.(diff.id)} title="预览文件">◫</button>}
      </header>
      {expanded && (diff.binary ? <div className="workspace-tools__empty">二进制文件已变更</div> : (
        <div className="workspace-tools__diff-body">
          {diff.hunks.map((hunk, hunkIndex) => <div key={`${diff.id}-${hunkIndex}`} className="workspace-tools__hunk">
            <div className="workspace-tools__hunk-header">{hunk.header}</div>
            {hunk.lines.map((line, lineIndex) => <div className="workspace-tools__diff-line" data-kind={line.kind} key={`${hunkIndex}-${lineIndex}`}>
              <span>{line.oldLineNumber ?? ''}</span><span>{line.newLineNumber ?? ''}</span>
              <code>{line.kind === 'addition' ? '+' : line.kind === 'deletion' ? '−' : ' '}{line.content}</code>
            </div>)}
          </div>)}
        </div>
      ))}
    </article>
  );
}

export function StructuredDiff({ state, controller }: { state: WorkspaceToolsState; controller: WorkspaceToolsController }) {
  const totals = state.changes.reduce((sum, change) => ({ additions: sum.additions + change.additions, deletions: sum.deletions + change.deletions }), { additions: 0, deletions: 0 });
  return <section className="workspace-tools__section">
    <div className="workspace-tools__summary"><strong>{state.changes.length} 个文件</strong><span className="workspace-tools__diff-stat--add">+{totals.additions}</span><span className="workspace-tools__diff-stat--del">−{totals.deletions}</span></div>
    <div className="workspace-tools__scroll workspace-tools__changes">
      {state.changes.length ? state.changes.map((diff) => <DiffFile key={diff.id} diff={diff} selected={state.selectedChangeId === diff.id} controller={controller} />) : <div className="workspace-tools__empty">工作区没有变更</div>}
    </div>
  </section>;
}
