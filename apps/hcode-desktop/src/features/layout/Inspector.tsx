import { X } from "lucide-react";
import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { ChangesInspector } from "../inspector/ChangesInspector";
import { EnvironmentInspector } from "../inspector/EnvironmentInspector";
import { FilesInspector } from "../inspector/FilesInspector";
import { HarmonyInspector } from "../inspector/HarmonyInspector";
import { InspectorTabs, type InspectorTab } from "../inspector/InspectorTabs";

export type InspectorTarget =
  | { kind: "workspace" }
  | { kind: "timelineItem"; key: string }
  | { kind: "file"; path: string }
  | { kind: "hcodeResult"; resultId: string };

export function Inspector({ onClose, runtime, target = { kind: "workspace" } }: {
  onClose?: () => void;
  runtime: AppServerRuntimeController;
  target?: InspectorTarget;
}) {
  const [tab, setTab] = useState<InspectorTab>(target.kind === "hcodeResult" ? "harmony" : "changes");
  return (
    <aside aria-label="HCode Inspector" className="inspector" role="complementary">
      <header className="inspector-title">
        <div><h2>详情</h2><span>{runtime.selectedThread?.title ?? "当前工作区"}</span></div>
        {onClose ? <button aria-label="关闭 Inspector" onClick={onClose} type="button"><X size={16} /></button> : null}
      </header>
      <InspectorTabs active={tab} onSelect={setTab} />
      <div className="inspector-content" role="tabpanel">
        {tab === "files" ? <FilesInspector runtime={runtime} /> : null}
        {tab === "changes" ? <ChangesInspector runtime={runtime} /> : null}
        {tab === "environment" ? <EnvironmentInspector runtime={runtime} /> : null}
        {tab === "harmony" ? <HarmonyInspector runtime={runtime} /> : null}
      </div>
    </aside>
  );
}
