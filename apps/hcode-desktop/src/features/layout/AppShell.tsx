import { Keyboard, MoreHorizontal, PanelRight } from "lucide-react";
import { Composer } from "../composer/Composer";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { EnvironmentCard } from "./EnvironmentCard";
import { Inspector } from "./Inspector";
import { SideRail } from "./SideRail";
import { StatusBar } from "./StatusBar";
import { ThreadList } from "./ThreadList";
import { Transcript } from "./Transcript";
import {
  selectCacheHitPercent,
  selectContextLeftPercent,
} from "../threads/threadSelectors";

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
  const thread = runtime.selectedThread;
  const workspaceTitle = thread?.title ?? "HCode 工作区";
  const workspaceSubtitle = [
    thread?.cwd ?? runtime.connection.codexHome,
    modelLabel,
    runtime.connection.status === "connected" ? "真实 app-server 会话" : runtime.connection.url,
  ].filter(Boolean).join(" · ");
  const contextPercent = thread ? selectContextLeftPercent(thread) : null;
  const cachePercent = thread ? selectCacheHitPercent(thread) : null;

  return (
    <div className="hcode-shell">
      <header className="app-titlebar">
        <div className="window-controls" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="app-title">HCode Desktop - Codex-style agent client</div>
        <div className="titlebar-status">
          <span>{runtime.connection.status === "connected" ? "app-server connected" : runtime.connection.status}</span>
          <strong>HCode</strong>
        </div>
      </header>
      <div className="hcode-shell-body">
        <SideRail onOpenSettings={onOpenSettings} />
        <div className="hcode-workspace">
          <header className="workspace-header">
            <div className="workspace-title-block">
              <h1>{workspaceTitle}</h1>
              <p>{workspaceSubtitle || "等待真实 app-server 返回工作区信息"}</p>
            </div>
            <div className="workspace-toolbar">
              <EnvironmentCard runtime={runtime} />
              <button type="button" aria-label="快捷键">
                <Keyboard size={16} />
              </button>
              <button type="button" aria-label="右侧上下文">
                <PanelRight size={16} />
              </button>
              <button type="button" aria-label="更多">
                <MoreHorizontal size={16} />
              </button>
            </div>
          </header>
          <div className="workspace-body">
            <ThreadList runtime={runtime} />
            <main aria-label="任务对话" className="workspace-main">
              <Transcript runtime={runtime} />
            </main>
          </div>
          <Composer
            cachePercent={cachePercent}
            contextPercent={contextPercent}
            costUsd={thread?.usage.totalCostUsd ?? null}
            disabled={runtime.connection.status !== "connected"}
            modelLabel={modelLabel}
            onSend={runtime.sendMessage}
          />
        </div>
        <Inspector runtime={runtime} />
      </div>
      <StatusBar runtime={runtime} />
    </div>
  );
}
