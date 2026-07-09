import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function ScheduledPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const activeApprovals = runtime.pendingApprovals.length;
  const runningThreadCount = (runtime.threadList?.data ?? []).filter((thread) => thread.status.type === "active").length;

  return (
    <div className="workspace-page scheduled-page">
      <header className="workspace-page-header">
        <div>
          <h2>已安排任务</h2>
          <p>展示当前 app-server 已返回的任务相关状态；定时任务和自动化队列需要后端提供正式 API 后接入。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{runtime.connection.status}</span>
        </div>
      </header>

      <section className="workspace-metric-grid">
        <div>
          <span>Threads</span>
          <strong>{runtime.threadList?.data.length ?? 0}</strong>
        </div>
        <div>
          <span>Active</span>
          <strong>{runningThreadCount}</strong>
        </div>
        <div>
          <span>Approvals</span>
          <strong>{activeApprovals}</strong>
        </div>
        <div>
          <span>Bot queues</span>
          <strong>{runtime.botConfig?.connectionCount ?? 0}</strong>
        </div>
      </section>

      <SettingsDataList
        title="Real task inputs"
        emptyLabel="app-server 当前没有返回线程或审批数据。"
        items={[
          ...((runtime.threadList?.data ?? []).slice(0, 8).map((thread) => ({
            id: `thread:${thread.id}`,
            label: thread.name ?? thread.preview ?? "未命名线程",
            meta: thread.preview ?? thread.modelProvider,
            status: thread.status.type,
            badges: ["thread", thread.modelProvider],
          }))),
          ...runtime.pendingApprovals.slice(0, 8).map((approval) => ({
            id: `approval:${approval.id}`,
            label: approval.title,
            meta: approval.description,
            status: approval.method,
            badges: ["approval"],
          })),
        ]}
      />

      <SettingsDataList
        title="Pending automation APIs"
        emptyLabel="当前没有待接入的自动化项。"
        items={[
          {
            id: "scheduled-jobs",
            label: "定时任务 / follow-up",
            meta: "需要 app-server 暴露 schedule/list、schedule/create、schedule/cancel 等 API。",
            status: "待接入 API",
          },
          {
            id: "multi-agent-queue",
            label: "多 Agent 队列",
            meta: "需要真实任务队列和审计事件，不能用本地假任务填充。",
            status: "待接入 API",
          },
          {
            id: "remote-tasks",
            label: "远程任务 / 团队审计",
            meta: "企业远程任务、团队审计和私有化控制面需要后端能力。",
            status: "待接入 API",
          },
        ]}
      />
    </div>
  );
}
