import { Check, ExternalLink, RotateCcw, X } from "lucide-react";
import type { UnifiedDiffFile, UnifiedDiffHunk, UnifiedDiffLine } from "./unifiedDiff";

export type HunkDecision = "accepted" | "rejected";

export function DiffFileView({ decisions, file, mode, onDecision, onOpenFile, workingHunk }: {
  decisions: Record<string, HunkDecision>;
  file: UnifiedDiffFile;
  mode: "unified" | "split";
  onDecision: (file: UnifiedDiffFile, hunk: UnifiedDiffHunk, decision: HunkDecision) => void;
  onOpenFile: (file: UnifiedDiffFile) => void;
  workingHunk: string | null;
}) {
  const path = file.newPath === "/dev/null" ? file.oldPath : file.newPath;
  return (
    <div className="diff-file-view" aria-label={`${path} 差异`}>
      <header>
        <strong title={path}>{path}</strong>
        <button onClick={() => onOpenFile(file)} type="button"><ExternalLink size={12} />打开文件</button>
      </header>
      {file.status === "renamed" ? <div className="diff-rename-state"><span>{file.oldPath}</span><b>→</b><span>{file.newPath}</span></div> : null}
      {file.isBinary ? <p className="integration-note">二进制文件已记录变更状态，不提供虚假的行级差异。</p> : file.hunks.map((hunk, index) => {
        const key = hunkKey(file, hunk);
        const decision = decisions[key];
        return (
          <section className={`diff-hunk${decision ? ` is-${decision}` : ""}`} key={key}>
            <div className="diff-hunk-header">
              <code>{hunk.header}</code>
              <div>
                <button className={decision === "accepted" ? "is-active" : undefined} disabled={workingHunk === key} onClick={() => onDecision(file, hunk, "accepted")} type="button"><Check size={12} />接受</button>
                <button className={decision === "rejected" ? "is-active danger" : "danger"} disabled={workingHunk === key || decision === "rejected"} onClick={() => onDecision(file, hunk, "rejected")} type="button">{workingHunk === key ? <RotateCcw className="spin" size={12} /> : <X size={12} />}拒绝</button>
              </div>
            </div>
            {mode === "split" ? <SplitHunk hunk={hunk} /> : <UnifiedHunk hunk={hunk} />}
            {decision ? <div className={`diff-hunk-decision diff-hunk-decision--${decision}`}>{decision === "accepted" ? "此 hunk 已审核接受" : "此 hunk 已从工作区回退"}</div> : null}
            {index < file.hunks.length - 1 ? <div className="diff-hunk-gap" /> : null}
          </section>
        );
      })}
    </div>
  );
}

function UnifiedHunk({ hunk }: { hunk: UnifiedDiffHunk }) {
  return <div className="diff-unified-lines">{hunk.lines.map((line, index) => <DiffLine key={`${index}:${line.oldLine}:${line.newLine}`} line={line} />)}</div>;
}

function DiffLine({ line }: { line: UnifiedDiffLine }) {
  return (
    <div className={`diff-line diff-line-${line.kind}`}>
      <span>{line.oldLine ?? ""}</span><span>{line.newLine ?? ""}</span>
      <code>{line.kind === "add" ? "+" : line.kind === "remove" ? "−" : " "}{line.content}</code>
    </div>
  );
}

function SplitHunk({ hunk }: { hunk: UnifiedDiffHunk }) {
  const rows: Array<{ left: UnifiedDiffLine | null; right: UnifiedDiffLine | null }> = [];
  let pendingRemovals: UnifiedDiffLine[] = [];
  const flush = (adds: UnifiedDiffLine[] = []) => {
    const count = Math.max(pendingRemovals.length, adds.length);
    for (let index = 0; index < count; index += 1) rows.push({ left: pendingRemovals[index] ?? null, right: adds[index] ?? null });
    pendingRemovals = [];
  };
  for (let lineIndex = 0; lineIndex < hunk.lines.length; lineIndex += 1) {
    const line = hunk.lines[lineIndex];
    if (line.kind === "remove") { pendingRemovals.push(line); continue; }
    if (line.kind === "add") {
      const additions = [line];
      while (hunk.lines[lineIndex + 1]?.kind === "add") {
        lineIndex += 1;
        additions.push(hunk.lines[lineIndex]);
      }
      flush(additions);
      continue;
    }
    flush();
    rows.push({ left: line, right: line });
  }
  flush();
  return <div className="diff-split-lines">{rows.map((row, index) => <div className="diff-split-row" key={index}><SplitCell line={row.left} side="old" /><SplitCell line={row.right} side="new" /></div>)}</div>;
}

function SplitCell({ line, side }: { line: UnifiedDiffLine | null; side: "old" | "new" }) {
  const hidden = line && ((side === "old" && line.kind === "add") || (side === "new" && line.kind === "remove"));
  return <div className={`diff-split-cell ${hidden || !line ? "is-empty" : `diff-line-${line.kind}`}`}><span>{line ? side === "old" ? line.oldLine ?? "" : line.newLine ?? "" : ""}</span><code>{hidden || !line ? "" : line.content}</code></div>;
}

export function hunkKey(file: UnifiedDiffFile, hunk: UnifiedDiffHunk) {
  return `${file.oldPath}:${file.newPath}:${hunk.oldStart}:${hunk.newStart}`;
}

export function createHunkPatch(file: UnifiedDiffFile, hunk: UnifiedDiffHunk) {
  const oldHeader = file.oldPath === "/dev/null" ? "/dev/null" : `a/${file.oldPath}`;
  const newHeader = file.newPath === "/dev/null" ? "/dev/null" : `b/${file.newPath}`;
  const lines = hunk.lines.map((line) => `${line.kind === "add" ? "+" : line.kind === "remove" ? "-" : line.kind === "meta" ? "" : " "}${line.content}`);
  return [`diff --git a/${file.oldPath} b/${file.newPath}`, `--- ${oldHeader}`, `+++ ${newHeader}`, hunk.header, ...lines, ""].join("\n");
}
