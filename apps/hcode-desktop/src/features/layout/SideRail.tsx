import {
  Archive,
  Bot,
  FolderKanban,
  MessageSquare,
  Plus,
  Puzzle,
  Search,
  Settings,
} from "lucide-react";

const navItems = [
  { label: "新对话", icon: Plus },
  { label: "搜索", icon: Search },
  { label: "已安排", icon: Archive },
  { label: "插件", icon: Puzzle },
  { label: "项目", icon: FolderKanban },
  { label: "对话", icon: MessageSquare },
  { label: "Bot", icon: Bot },
];

export function SideRail({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <nav className="side-rail" aria-label="HCode 导航">
      <div className="side-rail-mark">HC</div>
      {navItems.map(({ label, icon: Icon }) => (
        <button key={label} type="button" title={label} aria-label={label}>
          <Icon size={18} />
        </button>
      ))}
      <button
        className="side-rail-bottom"
        type="button"
        title="设置"
        aria-label="设置"
        onClick={onOpenSettings}
      >
        <Settings size={18} />
      </button>
    </nav>
  );
}
