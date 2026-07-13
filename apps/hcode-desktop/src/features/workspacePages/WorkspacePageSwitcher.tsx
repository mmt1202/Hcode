import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { Transcript } from "../layout/Transcript";
import type { WorkspaceView } from "../layout/SideRail";
import { ApprovalsDiffPage } from "./ApprovalsDiffPage";
import { AppGalleryPage } from "./AppGalleryPage";
import { BotsControlPage } from "./BotsControlPage";
import { DiagnosticsPage } from "./DiagnosticsPage";
import { DocsPage } from "./DocsPage";
import { ExtensionsPage } from "./ExtensionsPage";
import { FilesPage } from "./FilesPage";
import { MigrationPage } from "./MigrationPage";
import { ProjectAnalysisPage } from "./ProjectAnalysisPage";
import { ProjectsPage } from "./ProjectsPage";
import { SearchPage } from "./SearchPage";
import { ScheduledPage } from "./ScheduledPage";
import { UsagePage } from "./UsagePage";
import { WebviewVideoPage } from "./WebviewVideoPage";
import type { HcodeLifecycleRequest, HcodeLifecycleRun } from "../hcode/lifecycleTypes";

export function WorkspacePageSwitcher({
  lifecycleRuns,
  onRunLifecycle,
  runtime,
  view,
}: {
  lifecycleRuns: HcodeLifecycleRun[];
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<string>;
  runtime: AppServerRuntimeController;
  view: WorkspaceView;
}) {
  if (view === "search") {
    return <SearchPage runtime={runtime} />;
  }

  if (view === "approvals") {
    return <ApprovalsDiffPage runtime={runtime} />;
  }

  if (view === "usage") {
    return <UsagePage runtime={runtime} />;
  }

  if (view === "scheduled") {
    return <ScheduledPage runtime={runtime} />;
  }

  if (view === "extensions") {
    return <ExtensionsPage runtime={runtime} />;
  }

  if (view === "files") {
    return <FilesPage runtime={runtime} />;
  }

  if (view === "projects") {
    return <ProjectsPage runtime={runtime} />;
  }

  if (view === "analysis") {
    return <ProjectAnalysisPage runtime={runtime} />;
  }

  if (view === "diagnostics") {
    return <DiagnosticsPage runtime={runtime} />;
  }

  if (view === "docs") {
    return <DocsPage runtime={runtime} />;
  }

  if (view === "migration") {
    return <MigrationPage onRunLifecycle={onRunLifecycle} runtime={runtime} />;
  }

  if (view === "appgallery") {
    return <AppGalleryPage runtime={runtime} />;
  }

  if (view === "webviewVideo") {
    return <WebviewVideoPage runtime={runtime} />;
  }

  if (view === "bots") {
    return <BotsControlPage runtime={runtime} />;
  }

  return <Transcript lifecycleRuns={lifecycleRuns} onRunLifecycle={onRunLifecycle} runtime={runtime} />;
}
