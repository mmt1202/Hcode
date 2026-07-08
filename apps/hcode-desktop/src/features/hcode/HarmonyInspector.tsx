import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { DiagnosticsPanel } from "./DiagnosticsPanel";
import { DocsSearchPanel } from "./DocsSearchPanel";
import { MigrationPanel } from "./MigrationPanel";
import { ProjectAnalysisPanel } from "./ProjectAnalysisPanel";

export function HarmonyInspector({ runtime }: { runtime: AppServerRuntimeController }) {
  return (
    <div className="harmony-inspector">
      <ProjectAnalysisPanel runtime={runtime} />
      <DiagnosticsPanel />
      <DocsSearchPanel runtime={runtime} />
      <MigrationPanel />
    </div>
  );
}
