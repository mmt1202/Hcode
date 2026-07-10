import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { DiagnosticsPanel } from "./DiagnosticsPanel";
import { DocsSearchPanel } from "./DocsSearchPanel";
import { MigrationPanel } from "./MigrationPanel";
import { ProjectAnalysisPanel } from "./ProjectAnalysisPanel";

export function HarmonyInspector({ runtime }: { runtime: AppServerRuntimeController }) {
  return (
    <div className="harmony-inspector">
      <ProjectAnalysisPanel runtime={runtime} />
      <section className="hcode-panel">
        <h3>Harmony 工具链</h3>
        <dl>
          <div><dt>Workspace</dt><dd>{runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "未返回"}</dd></div>
          <div><dt>Summary</dt><dd>{runtime.hcodeSettings?.toolchainSummary ?? "未返回"}</dd></div>
        </dl>
        <div className="settings-data-list">
          {(runtime.hcodeSettings?.toolchainReports ?? []).map((report) => (
            <article className="settings-data-row" key={report.tool}>
              <div>
                <strong>{report.tool}</strong>
                <p>{report.detected?.resolvedPath ?? (report.candidateCommands.join(", ") || "no candidate")}</p>
              </div>
              <span>{report.status}</span>
            </article>
          ))}
        </div>
      </section>
      <DiagnosticsPanel runtime={runtime} />
      <DocsSearchPanel runtime={runtime} />
      <MigrationPanel />
    </div>
  );
}
