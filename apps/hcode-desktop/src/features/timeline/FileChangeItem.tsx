import type { TranscriptItem } from "../threads/threadTypes";
import { parseUnifiedDiff } from "../inspector/unifiedDiff";
import { FileDiff, FilePlus2, FileX2 } from "lucide-react";

type DiffTimelineItem = Extract<TranscriptItem, { type: "diff" }>;

export function FileChangeItem({ item }: { item: DiffTimelineItem }) {
  const model = parseUnifiedDiff(item.hunks.join("\n"), { maxLines: 1200 });
  if (model.files.length === 0) return <pre className="timeline-diff-detail" data-item-key={item.key}>{item.hunks.join("\n")}</pre>;
  return (
    <div className="timeline-change-summary" data-item-key={item.key}>
      <div><strong>{model.summary.files} 个文件已修改</strong><span className="diff-additions">+{model.summary.additions}</span><span className="diff-deletions">−{model.summary.deletions}</span></div>
      <ul>{model.files.slice(0, 8).map((file) => {
        const Icon = file.status === "added" ? FilePlus2 : file.status === "deleted" ? FileX2 : FileDiff;
        return <li key={`${file.oldPath}:${file.newPath}`}><Icon size={12} /><span>{file.newPath === "/dev/null" ? file.oldPath : file.newPath}</span><small className="diff-additions">+{file.additions}</small><small className="diff-deletions">−{file.deletions}</small></li>;
      })}</ul>
      {model.files.length > 8 ? <p>还有 {model.files.length - 8} 个文件，请在变更 Inspector 中查看。</p> : null}
    </div>
  );
}
