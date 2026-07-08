import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { ContextStatsPanel } from "../hcode/ContextStatsPanel";
import { HarmonyInspector } from "../hcode/HarmonyInspector";

export function Inspector({ runtime }: { runtime: AppServerRuntimeController }) {
  const [tab, setTab] = useState<"hcode" | "stats">("stats");
  const approvals = runtime.pendingApprovals.filter(
    (approval) => approval.threadId === runtime.selectedThread?.threadId,
  );

  return (
    <aside className="inspector" role="complementary" aria-label="HCode Inspector">
      <div className="inspector-tabs">
        <button
          type="button"
          onClick={() => setTab("stats")}
          aria-pressed={tab === "stats"}
        >
          上下文
        </button>
        <button
          type="button"
          onClick={() => setTab("hcode")}
          aria-pressed={tab === "hcode"}
        >
          HCode
        </button>
      </div>
      {approvals.length > 0 ? (
        <section className="hcode-panel approval-inspector">
          <h3>待审批</h3>
          {approvals.map((approval) => (
            <article key={approval.id}>
              <strong>{approval.title}</strong>
              <p>{approval.description}</p>
              <div className="approval-actions">
                <button type="button" onClick={() => runtime.answerApproval(approval.id, "accept")}>允许</button>
                <button type="button" onClick={() => runtime.answerApproval(approval.id, "decline")}>拒绝</button>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      {tab === "stats" ? <ContextStatsPanel runtime={runtime} /> : <HarmonyInspector runtime={runtime} />}
    </aside>
  );
}
