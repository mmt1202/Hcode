import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export function ChangesInspector({ runtime }: { runtime: AppServerRuntimeController }) {
  const approvals = runtime.pendingApprovals.filter((approval) => approval.threadId === runtime.selectedThreadId);
  const diff = runtime.gitDiffToRemote?.diff ?? "";
  return (
    <>
      {approvals.map((approval) => (
        <section className="hcode-panel approval-inspector" key={approval.id}>
          <div className="panel-title-row"><h2>{approval.title}</h2><span>{approval.status}</span></div>
          <p>{approval.description}</p>
          {approval.error ? <p className="approval-error">{approval.error}</p> : null}
          <div className="approval-actions">
            <button disabled={approval.status === "submitting"} onClick={() => runtime.answerApproval(approval.id, "accept")} type="button">允许</button>
            <button disabled={approval.status === "submitting"} onClick={() => runtime.answerApproval(approval.id, "decline")} type="button">拒绝</button>
          </div>
        </section>
      ))}
      <section className="hcode-panel inspector-list-panel">
        <div className="panel-title-row"><h2>Git 变更</h2><span>{diff ? `${diff.split("\n").length} 行` : "无变更"}</span></div>
        {diff ? <pre className="inspector-diff">{diff}</pre> : <p className="integration-note">当前工作区没有可显示的远端差异。</p>}
      </section>
    </>
  );
}
