import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";
import { collectActiveThreadItems } from "./shared";

function diffPreview(hunks: string[]) {
  return hunks.slice(0, 3).join("\n") || "No hunk preview";
}

export function ApprovalsDiffPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const items = collectActiveThreadItems(runtime);
  const approvals = items.filter((item) => item.type === "approvalRequest");
  const diffs = items.filter((item) => item.type === "diff");
  const commands = items.filter((item) => item.type === "commandExecution");
  const currentThreadLabel = runtime.selectedThread?.title ?? "未选择线程";

  return (
    <div className="workspace-page approval-page">
      <header className="workspace-page-header">
        <div>
          <h2>工具与审批</h2>
          <p>基于当前真实线程的 approval、diff 和命令执行项。缺失的 patch apply / revert API 会明确标注待接入。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{currentThreadLabel}</span>
          <span className="settings-state-pill">{runtime.connection.status}</span>
        </div>
      </header>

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
          <span>Commands</span>
          <strong>{commands.length}</strong>
        </div>
        <div>
          <span>Thread</span>
          <strong>{runtime.selectedThread ? "loaded" : "waiting"}</strong>
        </div>
      </section>

      <SettingsDataList
        title="等待审批"
        emptyLabel="当前真实线程没有 approval 请求。"
        items={approvals.map((item) => ({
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
            "Apply / revert RPC: 待接入 API",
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
          meta: item.output.slice(0, 220) || "No command output",
          status: item.status,
          badges: ["command"],
        }))}
      />

      <section className="settings-field-group">
        <h2>Integration status</h2>
        <p className="integration-note">
          当前页面只消费 thread item 和 approval runtime 数据。inline/split diff 切换、apply/revert patch、pre-commit review 仍需要
          app-server 提供更完整的 diff/action API。
        </p>
      </section>
    </div>
  );
}
