import { ChevronLeft, ChevronRight, Keyboard, Menu, MoreHorizontal, PanelRight } from "lucide-react";
import { useState } from "react";
import { Composer } from "../composer/Composer";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { EnvironmentCard } from "./EnvironmentCard";
import { Inspector } from "./Inspector";
import { SideRail } from "./SideRail";
import { StatusBar } from "./StatusBar";
import { ThreadList } from "./ThreadList";
import type { WorkspaceView } from "./SideRail";
import { WorkspacePageSwitcher } from "../workspacePages/WorkspacePageSwitcher";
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
  const [view, setView] = useState<WorkspaceView>("transcript");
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
        <div className="titlebar-menu" aria-hidden="true">
          <Menu size={15} />
          <ChevronLeft size={15} />
          <ChevronRight size={15} />
          <span>文件</span>
          <span>编辑</span>
          <span>视图</span>
        </div>
        <div className="app-title"><span className="status-dot" />HCode Desktop</div>
        <div className="titlebar-status">
          <span>{runtime.connection.status === "connected" ? "真实 app-server" : runtime.connection.status}</span>
          <strong>{modelLabel}</strong>
        </div>
      </header>
      <div className="hcode-shell-body">
        <SideRail
          activeView={view}
          onOpenSettings={onOpenSettings}
          onSelectView={setView}
          onStartThread={() => void runtime.startThread()}
        />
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
              <WorkspacePageSwitcher runtime={runtime} view={view} />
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
