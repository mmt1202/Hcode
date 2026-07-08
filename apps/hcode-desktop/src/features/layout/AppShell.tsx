import { Composer } from "../composer/Composer";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { EnvironmentCard } from "./EnvironmentCard";
import { Inspector } from "./Inspector";
import { SideRail } from "./SideRail";
import { StatusBar } from "./StatusBar";
import { ThreadList } from "./ThreadList";
import { Transcript } from "./Transcript";

export function AppShell({
  onOpenSettings,
  runtime,
}: {
  onOpenSettings: () => void;
  runtime: AppServerRuntimeController;
}) {
  const modelLabel = runtime.config?.config.model
    ?? runtime.selectedThread?.modelProvider
    ?? runtime.config?.config.model_provider
    ?? "provider unknown";

  return (
    <div className="hcode-shell">
      <SideRail onOpenSettings={onOpenSettings} />
      <div className="hcode-workspace">
        <header className="workspace-header">
          <EnvironmentCard runtime={runtime} />
        </header>
        <div className="workspace-body">
          <ThreadList runtime={runtime} />
          <main aria-label="任务对话" className="workspace-main">
            <Transcript runtime={runtime} />
          </main>
        </div>
        <Composer
          disabled={runtime.connection.status !== "connected"}
          modelLabel={modelLabel}
          onSend={runtime.sendMessage}
        />
      </div>
      <Inspector runtime={runtime} />
      <StatusBar runtime={runtime} />
    </div>
  );
}
