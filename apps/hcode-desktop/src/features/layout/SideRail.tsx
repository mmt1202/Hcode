import {
  Archive,
  Bell,
  BookOpen,
  Bot,
  Brain,
  Bug,
  Folder,
  FolderKanban,
  GitPullRequestArrow,
  ListChecks,
  MessageSquare,
  MonitorPlay,
  Network,
  Plus,
  Puzzle,
  Search,
  Settings,
  Sigma,
  Store,
  Users,
} from "lucide-react";
import { HCodeBrandMark } from "./HCodeBrandMark";

export type WorkspaceView =
  | "transcript"
  | "search"
  | "approvals"
  | "usage"
  | "scheduled"
  | "files"
  | "extensions"
  | "projects"
  | "analysis"
  | "diagnostics"
  | "docs"
  | "migration"
  | "appgallery"
  | "webviewVideo"
  | "bots"
  | "pullRequests"
  | "memory"
  | "agents"
  | "collaboration"
  | "inbox";

const workspaceViews: WorkspaceView[] = [
  "transcript",
  "search",
  "approvals",
  "usage",
  "scheduled",
  "files",
  "extensions",
  "projects",
  "analysis",
  "diagnostics",
  "docs",
  "migration",
  "appgallery",
  "webviewVideo",
  "bots",
  "pullRequests",
  "memory",
  "agents",
  "collaboration",
  "inbox",
];

export function isWorkspaceView(value: string | null | undefined): value is WorkspaceView {
  return Boolean(value && workspaceViews.includes(value as WorkspaceView));
}

const navGroups: Array<{
  id: string;
  label: string;
  items: Array<{ label: string; icon: typeof Plus; startsThread?: boolean; view?: WorkspaceView }>;
}> = [
  {
    id: "primary",
    label: "工作台",
    items: [
      { label: "新任务", icon: Plus, startsThread: true, view: "transcript" },
      { label: "对话", icon: MessageSquare, view: "transcript" },
      { label: "搜索", icon: Search, view: "search" },
      { label: "审批", icon: GitPullRequestArrow, view: "approvals" },
      { label: "通知", icon: Bell, view: "inbox" },
      { label: "文件", icon: Folder, view: "files" },
      { label: "已安排", icon: Archive, view: "scheduled" },
      { label: "插件", icon: Puzzle, view: "extensions" },
    ],
  },
  {
    id: "hcode",
    label: "HCode",
    items: [
      { label: "项目", icon: FolderKanban, view: "projects" },
      { label: "分析", icon: ListChecks, view: "analysis" },
      { label: "诊断", icon: Bug, view: "diagnostics" },
      { label: "文档", icon: BookOpen, view: "docs" },
      { label: "迁移", icon: GitPullRequestArrow, view: "migration" },
      { label: "上架", icon: Store, view: "appgallery" },
      { label: "视频", icon: MonitorPlay, view: "webviewVideo" },
    ],
  },
  {
    id: "runtime",
    label: "协作与上下文",
    items: [
      { label: "Memory", icon: Brain, view: "memory" },
      { label: "Agents", icon: Users, view: "agents" },
      { label: "协作", icon: Network, view: "collaboration" },
    ],
  },
  {
    id: "ops",
    label: "运行",
    items: [
      { label: "统计", icon: Sigma, view: "usage" },
      { label: "Bot", icon: Bot, view: "bots" },
    ],
  },
];

export function SideRail({
  activeView,
  canStartThread,
  onStartThread,
  onOpenSettings,
  onSelectView,
}: {
  activeView: WorkspaceView;
  canStartThread: boolean;
  onStartThread: () => void;
  onOpenSettings: () => void;
  onSelectView: (view: WorkspaceView) => void;
}) {
  return (
    <nav className="side-rail" aria-label="HCode 导航">
      <HCodeBrandMark className="side-rail-mark" decorative />
      {navGroups.map((group) => (
        <div className="side-rail-group" key={group.id}>
          <span>{group.label}</span>
          {group.items.map(({ label, icon: Icon, startsThread, view }) => (
            <button
              key={label}
              type="button"
              disabled={startsThread ? !canStartThread : false}
              title={label}
              aria-label={label}
              aria-pressed={view ? activeView === view : undefined}
              onClick={startsThread ? () => {
                onSelectView("transcript");
                onStartThread();
              } : view ? () => onSelectView(view) : undefined}
            >
              <Icon size={18} />
            </button>
          ))}
        </div>
      ))}
      <button className="side-rail-bottom" type="button" title="设置" aria-label="设置" onClick={onOpenSettings}>
        <Settings size={18} />
      </button>
    </nav>
  );
}
