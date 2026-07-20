import { Activity, FileDiff, FolderOpen, Sparkles, Terminal, UsersRound } from "lucide-react";

export type InspectorTab = "files" | "changes" | "terminal" | "environment" | "harmony" | "agents";

const tabs = [
  { id: "files", icon: FolderOpen, label: "文件" },
  { id: "changes", icon: FileDiff, label: "变更" },
  { id: "terminal", icon: Terminal, label: "终端" },
  { id: "agents", icon: UsersRound, label: "Agents" },
  { id: "environment", icon: Activity, label: "环境" },
  { id: "harmony", icon: Sparkles, label: "Harmony" },
] as const;

export function InspectorTabs({ active, onSelect }: { active: InspectorTab; onSelect: (tab: InspectorTab) => void }) {
  return (
    <div className="inspector-tabs" role="tablist" aria-label="Inspector 视图">
      {tabs.map(({ id, icon: Icon, label }) => (
        <button aria-selected={active === id} key={id} onClick={() => onSelect(id)} role="tab" type="button">
          <Icon size={14} />{label}
        </button>
      ))}
    </div>
  );
}
