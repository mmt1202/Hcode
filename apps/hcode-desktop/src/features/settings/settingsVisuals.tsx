import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Bot,
  Boxes,
  Braces,
  BrainCircuit,
  Brush,
  Cable,
  CircleUserRound,
  Code2,
  Database,
  Download,
  FileCode2,
  FileKey2,
  FileText,
  FolderGit2,
  Gauge,
  GitBranch,
  Globe2,
  HardDrive,
  Keyboard,
  KeyRound,
  Languages,
  Library,
  LockKeyhole,
  MonitorCog,
  PackageSearch,
  PlugZap,
  Puzzle,
  RadioTower,
  RefreshCw,
  ScrollText,
  Settings2,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Wrench,
} from "lucide-react";
import type { SettingsPageId } from "./settingsTypes";

export type SettingsVisualTone = "blue" | "cyan" | "emerald" | "orange" | "pink" | "violet";

const PAGE_ICONS: Partial<Record<SettingsPageId, LucideIcon>> = {
  appgallery: PackageSearch,
  appearance: Brush,
  archived: Database,
  bots: Bot,
  browser: Globe2,
  computer: MonitorCog,
  contextCost: Gauge,
  data: Download,
  diagnostics: Activity,
  environment: TerminalSquare,
  general: Languages,
  git: FolderGit2,
  harmony: Code2,
  hooks: Braces,
  keyboard: Keyboard,
  licenses: ScrollText,
  mcp: Cable,
  memory: BrainCircuit,
  migration: RefreshCw,
  models: Sparkles,
  openharmonyDocs: Library,
  permissions: ShieldCheck,
  personalization: CircleUserRound,
  plugins: Puzzle,
  profile: CircleUserRound,
  secrets: KeyRound,
  skills: Wrench,
  telemetry: RadioTower,
  updates: Download,
  version: FileText,
  worktrees: GitBranch,
};

const PAGE_TONES: Partial<Record<SettingsPageId, SettingsVisualTone>> = {
  appearance: "pink",
  bots: "orange",
  data: "cyan",
  general: "blue",
  harmony: "emerald",
  hooks: "violet",
  keyboard: "pink",
  licenses: "cyan",
  mcp: "violet",
  models: "blue",
  openharmonyDocs: "emerald",
  permissions: "orange",
  plugins: "violet",
  skills: "emerald",
  telemetry: "cyan",
  updates: "blue",
  version: "cyan",
};

export function settingsToneForPage(pageId: SettingsPageId): SettingsVisualTone {
  return PAGE_TONES[pageId] ?? "blue";
}

export function SettingsPageIcon({
  className,
  pageId,
  size = 18,
  strokeWidth = 1.8,
}: {
  className?: string;
  pageId: SettingsPageId;
  size?: number;
  strokeWidth?: number;
}) {
  const Icon = PAGE_ICONS[pageId] ?? Settings2;
  return <Icon aria-hidden="true" className={className} size={size} strokeWidth={strokeWidth} />;
}

export const settingsVisualGlyphs = {
  automation: Activity,
  code: FileCode2,
  integration: PlugZap,
  localData: HardDrive,
  privacy: LockKeyhole,
  runtime: Boxes,
  secrets: FileKey2,
} as const;
