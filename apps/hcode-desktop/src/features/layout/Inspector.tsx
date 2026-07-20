import { X } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { ChangesInspector } from "../inspector/ChangesInspector";
import { EnvironmentInspector } from "../inspector/EnvironmentInspector";
import { FilesInspector } from "../inspector/FilesInspector";
import { HarmonyInspector } from "../inspector/HarmonyInspector";
import { InspectorTabs, type InspectorTab } from "../inspector/InspectorTabs";
import { AgentsInspector } from "../inspector/AgentsInspector";
import { CommandInspector } from "../inspector/CommandInspector";

export type InspectorTarget =
  | { kind: "workspace" }
  | { kind: "timelineItem"; key: string }
  | { kind: "file"; path: string; line?: number }
  | { kind: "hcodeResult"; resultId: string };

function tabForTarget(target: InspectorTarget, runtime: AppServerRuntimeController): InspectorTab {
  if (target.kind === "file") return "files";
  if (target.kind === "hcodeResult") return "harmony";
  if (target.kind === "timelineItem") {
    const item = runtime.selectedThread?.items.find((entry) => entry.key === target.key);
    if (item?.type === "diff" || item?.type === "approvalRequest") return "changes";
    if (item?.type === "commandExecution") return "terminal";
    return "environment";
  }
  return "changes";
}

function savedInspectorTab(): InspectorTab | null {
  const value = localStorage.getItem("hcode:inspector:tab");
  return value === "files" || value === "changes" || value === "terminal" || value === "environment" || value === "harmony" || value === "agents" ? value : null;
}

export function Inspector({ onClose, runtime, target = { kind: "workspace" } }: {
  onClose?: () => void;
  runtime: AppServerRuntimeController;
  target?: InspectorTarget;
}) {
  const [tab, setTab] = useState<InspectorTab>(() => target.kind === "workspace" ? savedInspectorTab() ?? tabForTarget(target, runtime) : tabForTarget(target, runtime));
  useEffect(() => setTab(target.kind === "workspace" ? savedInspectorTab() ?? tabForTarget(target, runtime) : tabForTarget(target, runtime)), [runtime.selectedThread?.threadId, target]);
  useEffect(() => localStorage.setItem("hcode:inspector:tab", tab), [tab]);
  return (
    <div className="inspector">
      <header className="inspector-title">
        <div><h2>详情</h2><span>{runtime.selectedThread?.title ?? "当前工作区"}</span></div>
        {onClose ? <button aria-label="关闭 Inspector" onClick={onClose} type="button"><X size={16} /></button> : null}
      </header>
      <InspectorTabs active={tab} onSelect={setTab} />
      <div className="inspector-content" role="tabpanel">
        {tab === "files" ? <FilesInspector initialLine={target.kind === "file" ? target.line : undefined} initialPath={target.kind === "file" ? target.path : undefined} runtime={runtime} /> : null}
        {tab === "changes" ? <ChangesInspector runtime={runtime} /> : null}
        {tab === "terminal" ? <CommandInspector runtime={runtime} selectedKey={target.kind === "timelineItem" ? target.key : undefined} /> : null}
        {tab === "agents" ? <AgentsInspector runtime={runtime} /> : null}
        {tab === "environment" ? <EnvironmentInspector runtime={runtime} /> : null}
        {tab === "harmony" ? <HarmonyInspector runtime={runtime} /> : null}
      </div>
    </div>
  );
}
