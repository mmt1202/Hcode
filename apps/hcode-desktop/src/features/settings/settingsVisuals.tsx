import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Bell,
  Bot,
  Boxes,
  Braces,
  BrainCircuit,
  Brush,
  Cable,
  CircleUser,
  Code2,
  Database,
  Download,
  FileCode2,
  FileKey,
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
  Monitor,
  PackageSearch,
  Plug,
  Puzzle,
  Radio,
  RefreshCw,
  ScrollText,
  Settings2,
  ShieldCheck,
  Sparkles,
  Terminal,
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
  computer: Monitor,
  contextCost: Gauge,
  data: Download,
  diagnostics: Activity,
  environment: Terminal,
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
  notifications: Bell,
  openharmonyDocs: Library,
  permissions: ShieldCheck,
  personalization: CircleUser,
  plugins: Puzzle,
  profile: CircleUser,
  secrets: KeyRound,
  skills: Wrench,
  telemetry: Radio,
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
  notifications: "cyan",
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
  integration: Plug,
  localData: HardDrive,
  privacy: LockKeyhole,
  runtime: Boxes,
  secrets: FileKey,
} as const;
