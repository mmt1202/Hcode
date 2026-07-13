import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { ContextStatsPanel } from "../hcode/ContextStatsPanel";

export function EnvironmentInspector({ runtime }: { runtime: AppServerRuntimeController }) {
  const desktop = runtime.connection.desktopRuntime;
  const toolReports = runtime.hcodeSettings?.toolchainReports ?? [];
  return (
    <>
      <ContextStatsPanel runtime={runtime} />
      <section className="hcode-panel inspector-list-panel">
        <div className="panel-title-row"><h2>运行环境</h2><span>{runtime.connection.status}</span></div>
        <dl className="inspector-kv">
          <div><dt>Workspace</dt><dd>{runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "未选择"}</dd></div>
          <div><dt>App-server</dt><dd>{desktop?.appServerWsUrl ?? runtime.connection.url}</dd></div>
          <div><dt>Runtime</dt><dd>{desktop?.runtimeCommand ?? "未检测到"}</dd></div>
          <div><dt>Platform</dt><dd>{desktop?.platform ?? runtime.connection.platformOs ?? "未返回"}</dd></div>
          <div><dt>MCP</dt><dd>{runtime.mcpServers?.data.length ?? 0}</dd></div>
          <div><dt>Skills</dt><dd>{runtime.skills?.data.reduce((total, item) => total + item.skills.length, 0) ?? 0}</dd></div>
          <div><dt>Harmony tools</dt><dd>{toolReports.filter((report) => report.status === "available").length}/{toolReports.length}</dd></div>
        </dl>
      </section>
    </>
  );
}
