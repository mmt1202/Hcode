export type SettingsPageId =
  | "appgallery"
  | "appearance"
  | "archived"
  | "bots"
  | "browser"
  | "computer"
  | "contextCost"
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
  | "notifications"
  | "openharmonyDocs"
  | "permissions"
  | "personalization"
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
