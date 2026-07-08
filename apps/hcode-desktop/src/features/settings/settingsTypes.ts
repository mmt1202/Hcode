export type SettingsPageId =
  | "appgallery"
  | "appearance"
  | "archived"
  | "bots"
  | "browser"
  | "computer"
  | "data"
  | "diagnostics"
  | "environment"
  | "general"
  | "git"
  | "harmony"
  | "hooks"
  | "keyboard"
  | "licenses"
  | "mcp"
  | "memory"
  | "migration"
  | "models"
  | "openharmonyDocs"
  | "permissions"
  | "personalization"
  | "pet"
  | "plugins"
  | "profile"
  | "secrets"
  | "skills"
  | "telemetry"
  | "updates"
  | "version"
  | "worktrees";

export interface SettingsPageDefinition {
  id: SettingsPageId;
  label: string;
  description: string;
}

export interface SettingsSectionDefinition {
  id: string;
  label: string;
  pages: SettingsPageDefinition[];
}
