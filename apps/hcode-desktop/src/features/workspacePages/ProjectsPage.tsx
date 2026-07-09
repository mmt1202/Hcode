import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function ProjectsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const threads = runtime.threadList?.data ?? [];
  const workspaceRoot = runtime.hcodeSettings?.toolchainWorkspaceRoot ?? runtime.selectedThread?.cwd ?? runtime.connection.codexHome ?? "未返回";
  const tools = runtime.hcodeSettings?.toolchainReports ?? [];

  return (
    <div className="workspace-page projects-page">
      <header className="workspace-page-header">
        <div>
          <h2>项目与工作区</h2>
          <p>以真实线程、当前工作目录和 HCode 工具链检测结果组织项目视图。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{workspaceRoot}</span>
        </div>
      </header>

      <section className="workspace-metric-grid">
        <div>
          <span>Threads</span>
          <strong>{threads.length}</strong>
        </div>
        <div>
          <span>Providers</span>
          <strong>{runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0}</strong>
        </div>
        <div>
          <span>Tools</span>
          <strong>{tools.filter((tool) => tool.status === "available").length}/{tools.length}</strong>
        </div>
        <div>
          <span>Docs</span>
          <strong>{runtime.docsSummary?.documentCount ?? 0}</strong>
        </div>
      </section>

      <SettingsDataList
        title="Recent project threads"
        emptyLabel="app-server 当前没有返回项目线程。"
        items={threads.map((thread) => ({
          id: thread.id,
          label: thread.name ?? thread.preview ?? "未命名线程",
          meta: thread.preview ?? thread.modelProvider,
          status: thread.status.type,
          badges: [thread.modelProvider, "thread"],
        }))}
      />

      <SettingsDataList
        title="Harmony toolchain"
        emptyLabel={runtime.errors["hcodeSettings/read"] ?? "app-server 当前没有返回 HCode 工具链检测。"}
        items={tools.map((tool) => ({
          id: tool.tool,
          label: tool.tool,
          meta: (tool.detected?.resolvedPath ?? tool.candidateCommands.join(", ")) || "no candidate",
          status: tool.status,
          badges: ["toolchain"],
        }))}
      />
    </div>
  );
}
