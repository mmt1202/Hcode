import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useState } from "react";
import { SettingsDataList } from "../settings/pages/SettingsDataList";
import { collectActiveThreadItems } from "./shared";

function diffPreview(hunks: string[]) {
  return hunks.slice(0, 3).join("\n") || "未返回 diff 片段";
}

function compactPreview(value: string, fallback: string) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return fallback;
  }

  return normalized.length > 240 ? `${normalized.slice(0, 240)}...` : normalized;
}

export function ApprovalsDiffPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const items = collectActiveThreadItems(runtime);
  const approvals = runtime.pendingApprovals.filter((approval) => approval.threadId === runtime.selectedThread?.threadId);
  const transcriptApprovals = items.filter((item) => item.type === "approvalRequest");
  const diffs = items.filter((item) => item.type === "diff");
  const commands = items.filter((item) => item.type === "commandExecution");
  const toolCalls = items.filter((item) => item.type === "toolCall");
  const events = items.filter((item) => item.type === "event");
  const plans = items.filter((item) => item.type === "plan");
  const reasoningItems = items.filter((item) => item.type === "reasoning");
  const toolActivityCount = commands.length + toolCalls.length;
  const traceCount = events.length + plans.length + reasoningItems.length;
  const currentThreadLabel = runtime.selectedThread?.title ?? "未选择线程";
  const [reviewState, setReviewState] = useState<string | null>(null);
  const [approvalState, setApprovalState] = useState<string | null>(null);

  async function startReview() {
    setReviewState("正在调用 review/start...");
    try {
      const response = await runtime.reviewCurrentThread({
        delivery: "inline",
        target: { type: "uncommittedChanges" },
      });
      setReviewState(`Review 已启动：${response.reviewThreadId}`);
    } catch (error) {
      setReviewState(error instanceof Error ? error.message : "启动 review 失败");
    }
  }

  function answerApproval(id: string | number, decision: "accept" | "decline") {
    runtime.answerApproval(id, decision);
    setApprovalState(`${decision === "accept" ? "已允许" : "已拒绝"}审批 ${String(id)}`);
  }

  return (
    <div className="workspace-page approval-page">
      <header className="workspace-page-header">
        <div>
          <h2>工具与审批</h2>
          <p>基于当前真实线程的 approval、diff 和命令执行项，保持 Codex 式审批与 Review 工作流。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{currentThreadLabel}</span>
          <span className="settings-state-pill">{runtime.connection.status}</span>
          <button type="button" className="workspace-action-button" onClick={() => void startReview()}>
            Review
          </button>
        </div>
      </header>

      {reviewState ? <p className="integration-note">{reviewState}</p> : null}
      {approvalState ? <p className="integration-note">{approvalState}</p> : null}

      <section className="workspace-metric-grid">
        <div>
          <span>Approvals</span>
          <strong>{approvals.length}</strong>
        </div>
        <div>
          <span>Diffs</span>
          <strong>{diffs.length}</strong>
        </div>
        <div>
          <span>Tool runs</span>
          <strong>{toolActivityCount}</strong>
        </div>
        <div>
          <span>Trace</span>
          <strong>{traceCount}</strong>
        </div>
      </section>

      <section className="settings-field-group">
        <h2>等待审批</h2>
        {approvals.length === 0 ? <p className="integration-note">当前真实线程没有 approval 请求。</p> : null}
        <div className="settings-data-list">
          {approvals.map((approval) => (
            <article className="settings-data-row" key={approval.id}>
              <div>
                <strong>{approval.title}</strong>
                <p>{approval.description}</p>
                <dl className="settings-data-details">
                  <div>
                    <dt>method</dt>
                    <dd>{approval.method}</dd>
                  </div>
                  <div>
                    <dt>item</dt>
                    <dd>{approval.itemId}</dd>
                  </div>
                </dl>
                <div className="settings-chip-row">
                  <span>{currentThreadLabel}</span>
                  <span>{approval.turnId}</span>
                </div>
              </div>
              <div className="settings-row-actions">
                <button type="button" onClick={() => answerApproval(approval.id, "accept")}>允许</button>
                <button type="button" onClick={() => answerApproval(approval.id, "decline")}>拒绝</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <SettingsDataList
        title="Transcript approval items"
        emptyLabel="当前 transcript 没有 approval item。"
        items={transcriptApprovals.map((item) => ({
          id: item.id,
          label: item.title,
          meta: item.description,
          status: item.status,
          badges: ["approval", currentThreadLabel],
        }))}
      />

      <SettingsDataList
        title="Diff 预览"
        emptyLabel="当前真实线程没有 diff 项。"
        items={diffs.map((item) => ({
          id: item.id,
          label: item.filePath,
          meta: diffPreview(item.hunks),
          status: `${item.hunks.length} hunks`,
          details: [
            `Preview lines: ${item.hunks.length}`,
            "Patch action: follows app-server approval and review state",
          ],
          badges: ["diff", "review"],
        }))}
      />

      <SettingsDataList
        title="命令执行"
        emptyLabel="当前真实线程没有命令执行项。"
        items={commands.map((item) => ({
          id: item.id,
          label: item.command,
          meta: compactPreview(item.output, "命令尚未返回输出"),
          status: item.status,
          details: [
            item.cwd ? `cwd: ${item.cwd}` : "cwd: app-server did not report cwd",
            item.exitCode === null || item.exitCode === undefined ? "exit: pending" : `exit: ${item.exitCode}`,
            item.durationMs === null || item.durationMs === undefined ? "duration: pending" : `duration: ${item.durationMs}ms`,
          ],
          badges: ["command"],
        }))}
      />

      <SettingsDataList
        title="工具调用"
        emptyLabel="当前真实线程没有 MCP、动态工具、协作 Agent 或 Web Search 调用。"
        items={toolCalls.map((item) => ({
          id: item.id,
          label: item.name,
          meta: compactPreview(item.output || item.input, "工具尚未返回 payload"),
          status: item.status,
          details: [
            `input: ${compactPreview(item.input, "empty")}`,
            `output: ${compactPreview(item.output, "pending")}`,
            item.durationMs === null || item.durationMs === undefined ? "duration: pending" : `duration: ${item.durationMs}ms`,
          ],
          badges: ["tool", item.name],
        }))}
      />

      <SettingsDataList
        title="计划与推理"
        emptyLabel="当前真实线程没有 plan 或 reasoning 项。"
        items={[...plans, ...reasoningItems].map((item) => ({
          id: `${item.type}-${item.id}`,
          label: item.type === "plan" ? "Plan" : "Reasoning",
          meta: compactPreview(item.text, "尚未返回文本"),
          status: item.type,
          badges: [item.type, currentThreadLabel],
        }))}
      />

      <SettingsDataList
        title="运行事件"
        emptyLabel="当前真实线程没有事件项。"
        items={events.map((item) => ({
          id: item.id,
          label: item.title,
          meta: compactPreview(item.description, "尚未返回事件详情"),
          status: item.status,
          badges: ["event", currentThreadLabel],
        }))}
      />

      <section className="settings-field-group">
        <h2>Integration status</h2>
        <p className="integration-note">
          当前页面消费 thread item、approval runtime 数据，并通过真实 <code>review/start</code> 启动 review。
          Diff 明细、命令输出、工具调用、计划、推理、事件和审批状态都来自当前 app-server thread 数据。
        </p>
      </section>
    </div>
  );
}
