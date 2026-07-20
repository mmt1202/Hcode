import { CheckCheck, Columns2, FileDiff, FilePlus2, FileX2, Files, List, RotateCcw, Send, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { parseUnifiedDiff, type UnifiedDiffFile } from "./unifiedDiff";
import { createHunkPatch, DiffFileView, hunkKey, type HunkDecision } from "./DiffFileView";

const statusLabels = {
  added: "新增",
  binary: "二进制",
  deleted: "删除",
  modified: "修改",
  renamed: "重命名",
} as const;

const approvalStatusLabels = {
  failed: "失败",
  pending: "等待决定",
  resolved: "已处理",
  submitting: "正在提交",
} as const;

function DiffFileIcon({ file }: { file: UnifiedDiffFile }) {
  if (file.status === "added") return <FilePlus2 size={14} />;
  if (file.status === "deleted") return <FileX2 size={14} />;
  return <FileDiff size={14} />;
}

export function ChangesInspector({ runtime }: { runtime: AppServerRuntimeController }) {
  const approvals = runtime.pendingApprovals.filter((approval) => approval.threadId === runtime.selectedThreadId);
  const diff = runtime.selectedThread?.turnDiff || runtime.gitDiffToRemote?.diff || "";
  const model = useMemo(() => parseUnifiedDiff(diff), [diff]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scope, setScope] = useState<"single" | "all">("single");
  const [viewMode, setViewMode] = useState<"unified" | "split">("unified");
  const [decisions, setDecisions] = useState<Record<string, HunkDecision>>({});
  const [workingHunk, setWorkingHunk] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [reviewState, setReviewState] = useState<"idle" | "running" | "started" | "failed">("idle");
  const [reviewMessage, setReviewMessage] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => setSelectedIndex(0), [diff]);
  const selectedFile = model.files[selectedIndex] ?? model.files[0] ?? null;
  const workspace = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot;
  const latestTurnChange = [...(runtime.selectedThread?.items ?? [])].reverse().find((item) => item.type === "diff") ?? null;
  const allHunks = model.files.flatMap((file) => file.hunks.map((hunk) => ({ file, hunk, key: hunkKey(file, hunk) })));
  const reviewedCount = allHunks.filter(({ key }) => Boolean(decisions[key])).length;
  const rejectedCount = allHunks.filter(({ key }) => decisions[key] === "rejected").length;

  async function refreshDiff() {
    if (!workspace || refreshing) return;
    setRefreshing(true);
    try {
      await runtime.readGitDiffToRemote({ cwd: workspace });
    } finally {
      setRefreshing(false);
    }
  }

  async function startReview() {
    if (!runtime.selectedThreadId || reviewState === "running") return;
    setReviewState("running");
    setReviewMessage("");
    try {
      await runtime.reviewCurrentThread({
        delivery: "inline",
        target: { type: "uncommittedChanges" },
      });
      setReviewState("started");
      setReviewMessage("Review 已加入当前任务时间线");
    } catch (error) {
      setReviewState("failed");
      setReviewMessage(error instanceof Error ? error.message : "启动 Review 失败");
    }
  }

  async function decideHunk(file: UnifiedDiffFile, hunk: UnifiedDiffFile["hunks"][number], decision: HunkDecision) {
    const key = hunkKey(file, hunk);
    if (decision === "accepted") {
      setDecisions((current) => ({ ...current, [key]: decision }));
      return;
    }
    if (!workspace || workingHunk) return;
    setWorkingHunk(key);
    setOperationError(null);
    try {
      await reversePatch(createHunkPatch(file, hunk));
      setDecisions((current) => ({ ...current, [key]: decision }));
      await refreshDiff();
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : "回退 hunk 失败");
    } finally {
      setWorkingHunk(null);
    }
  }

  async function reversePatch(patch: string) {
    if (!workspace) throw new Error("当前任务没有工作区");
    const separator = workspace.includes("\\") ? "\\" : "/";
    const patchPath = `${workspace.replace(/[\\/]$/, "")}${separator}.git${separator}hcode-review-${Date.now()}.patch`;
    try {
      const bytes = new TextEncoder().encode(patch);
      let binary = "";
      bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
      await runtime.writeFsFile({ dataBase64: btoa(binary), path: patchPath });
      const result = await runtime.executeCommand({ command: ["git", "apply", "--reverse", "--whitespace=nowarn", patchPath], cwd: workspace });
      if (result.exitCode !== 0) throw new Error(result.stderr || result.stdout || `git apply 退出码 ${result.exitCode}`);
    } finally {
      await runtime.removePath({ force: true, path: patchPath, recursive: false }).catch(() => undefined);
    }
  }

  async function undoLatestTurnChanges() {
    if (!latestTurnChange || workingHunk || !window.confirm("撤销最近一轮 Agent 文件修改？此操作只回退该轮记录的 patch。")) return;
    setWorkingHunk("latest-turn");
    setOperationError(null);
    try {
      await reversePatch(latestTurnChange.hunks.join("\n"));
      await refreshDiff();
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : "撤销本轮文件修改失败");
    } finally {
      setWorkingHunk(null);
    }
  }

  function acceptAllHunks() {
    setDecisions(Object.fromEntries(allHunks.map(({ key }) => [key, "accepted" as const])));
  }

  async function rejectAllPendingHunks() {
    const pending = allHunks.filter(({ key }) => !decisions[key]);
    if (!workspace || workingHunk || pending.length === 0 || !window.confirm(`回退剩余 ${pending.length} 个 hunk？`)) return;
    setWorkingHunk("all-pending");
    setOperationError(null);
    try {
      await reversePatch(pending.map(({ file, hunk }) => createHunkPatch(file, hunk)).join("\n"));
      setDecisions((current) => ({ ...current, ...Object.fromEntries(pending.map(({ key }) => [key, "rejected" as const])) }));
      await refreshDiff();
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : "批量回退 hunk 失败");
    } finally {
      setWorkingHunk(null);
    }
  }

  async function completeReview() {
    if (!runtime.selectedThreadId || allHunks.length === 0 || reviewedCount !== allHunks.length) return;
    const summary = `Diff Review 已完成：接受 ${allHunks.length - rejectedCount} 个 hunk，拒绝并回退 ${rejectedCount} 个 hunk。请基于当前工作区继续执行，并在需要时重新构建或验证。`;
    setReviewState("running");
    try {
      if (runtime.selectedThread?.activeTurnId) await runtime.steerSelectedTurn(summary);
      else await runtime.sendMessage(summary);
      setReviewState("started");
      setReviewMessage("Review 结果已发送给当前 Agent");
    } catch (error) {
      setReviewState("failed");
      setReviewMessage(error instanceof Error ? error.message : "提交 Review 结果失败");
    }
  }

  function openFile(file: UnifiedDiffFile) {
    const relativePath = file.newPath === "/dev/null" ? file.oldPath : file.newPath;
    window.dispatchEvent(new CustomEvent("hcode:openReference", {
      detail: { line: file.hunks[0]?.newStart ?? file.hunks[0]?.oldStart, path: relativePath },
    }));
  }
  return (
    <>
      {approvals.map((approval) => (
        <section className="hcode-panel approval-inspector" key={approval.id}>
          <div className="panel-title-row"><h2>{approval.title}</h2><span>{approvalStatusLabels[approval.status]}</span></div>
          <p>{approval.description}</p>
          {approval.error ? <p className="approval-error">{approval.error}</p> : null}
          <div className="approval-actions">
            <button aria-label={`允许 ${approval.title}`} disabled={approval.status !== "pending"} onClick={() => runtime.answerApproval(approval.id, "accept")} type="button">允许</button>
            <button aria-label={`拒绝 ${approval.title}`} disabled={approval.status !== "pending"} onClick={() => runtime.answerApproval(approval.id, "decline")} type="button">拒绝</button>
          </div>
        </section>
      ))}
      <section className="hcode-panel inspector-list-panel">
        <div className="panel-title-row"><h2>Git 变更</h2><span>{model.summary.files ? `${model.summary.files} 个文件` : "无变更"}</span></div>
        <div className="diff-toolbar">
          <button disabled={!workspace || refreshing} onClick={() => void refreshDiff()} type="button">{refreshing ? "正在刷新" : "刷新变更"}</button>
          <button disabled={!runtime.selectedThreadId || reviewState === "running"} onClick={() => void startReview()} type="button">{reviewState === "running" ? "正在启动 Review" : "审查未提交变更"}</button>
          <button className="danger" disabled={!latestTurnChange || Boolean(workingHunk)} onClick={() => void undoLatestTurnChanges()} type="button"><RotateCcw size={12} />撤销最近一轮修改</button>
        </div>
        {reviewMessage ? <p className={`diff-review-state diff-review-${reviewState}`} role="status">{reviewMessage}</p> : null}
        {model.summary.files ? (
          <div className="diff-workbench">
            <div className="diff-summary" aria-label="变更统计">
              <span>{model.summary.files} 个文件</span>
              <span className="diff-additions">+{model.summary.additions}</span>
              <span className="diff-deletions">−{model.summary.deletions}</span>
              {runtime.gitDiffToRemote?.sha ? <code>{runtime.gitDiffToRemote.sha.slice(0, 8)}</code> : null}
            </div>
            <div className="diff-view-controls">
              <div><button aria-pressed={scope === "single"} onClick={() => setScope("single")} type="button"><List size={12} />单文件</button><button aria-pressed={scope === "all"} onClick={() => setScope("all")} type="button"><Files size={12} />全部文件</button></div>
              <div><button aria-pressed={viewMode === "unified"} onClick={() => setViewMode("unified")} type="button"><List size={12} />统一</button><button aria-pressed={viewMode === "split"} onClick={() => setViewMode("split")} type="button"><Columns2 size={12} />并排</button></div>
            </div>
            {allHunks.length ? <div className="diff-review-progress">
              <span>已审核 {reviewedCount}/{allHunks.length} · 接受 {reviewedCount - rejectedCount} · 拒绝 {rejectedCount}</span>
              <div>
                <button disabled={Boolean(workingHunk)} onClick={acceptAllHunks} type="button"><CheckCheck size={12} />全部接受</button>
                <button className="danger" disabled={Boolean(workingHunk) || reviewedCount === allHunks.length} onClick={() => void rejectAllPendingHunks()} type="button"><XCircle size={12} />拒绝未审核</button>
                <button disabled={reviewedCount !== allHunks.length || reviewState === "running"} onClick={() => void completeReview()} type="button"><Send size={12} />完成 Review</button>
              </div>
            </div> : null}
            {operationError ? <p className="diff-operation-error" role="alert"><RotateCcw size={12} />{operationError}</p> : null}
            <div className="diff-file-list" aria-label="变更文件">
              {model.files.map((file, index) => (
                <button
                  aria-pressed={selectedFile === file}
                  key={`${file.oldPath}:${file.newPath}`}
                  onClick={() => setSelectedIndex(index)}
                  type="button"
                >
                  <DiffFileIcon file={file} />
                  <span title={file.newPath}>{file.newPath === "/dev/null" ? file.oldPath : file.newPath}</span>
                  <small>{statusLabels[file.status]}</small>
                  <b className="diff-additions">+{file.additions}</b>
                  <b className="diff-deletions">−{file.deletions}</b>
                </button>
              ))}
            </div>
            {(scope === "all" ? model.files : selectedFile ? [selectedFile] : []).map((file) => <DiffFileView decisions={decisions} file={file} key={`${file.oldPath}:${file.newPath}`} mode={viewMode} onDecision={(targetFile, hunk, decision) => void decideHunk(targetFile, hunk, decision)} onOpenFile={openFile} workingHunk={workingHunk} />)}
            {model.truncated ? <p className="diff-truncated">Diff 过长，仅显示前 {model.parsedLineCount} 行。</p> : null}
          </div>
        ) : <p className="integration-note">当前工作区没有可显示的远端差异。</p>}
      </section>
    </>
  );
}
