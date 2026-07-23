import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useT } from "../i18n/i18n";
import { settingsPageDescription, settingsPageLabel } from "./settingsCatalogI18n";
import type { SettingsPageDefinition } from "./settingsTypes";
import { SettingsPageIcon, settingsToneForPage } from "./settingsVisuals";
import { ModelProviderSettings } from "./pages/ModelProviderSettings";
import { ProviderModelIntelligence } from "./pages/ProviderModelIntelligence";
import { ProviderRuntimeRestartCard } from "./pages/ProviderRuntimeRestartCard";
import { PluginsSettings } from "./pages/PluginsSettings";
import { SkillsSettings } from "./pages/SkillsSettings";
import {
  DocsSettingsPanel,
  HarmonySettingsPanel,
  LicenseTelemetrySettingsPanel,
  VersionSettingsPanel,
} from "./pages/ProductSettingsPanels";
import {
  AppearancePreferencesSettings,
  GeneralPreferencesSettings,
} from "./pages/GeneralAppearanceSettings";
import {
  KeyboardPreferencesSettings,
  PermissionsPreferencesSettings,
  ProviderSecretsSummary,
} from "./pages/KeyboardSecuritySettings";
import { McpManagementSettings } from "./pages/McpManagementSettings";
import { BotManagementSettings } from "./pages/BotManagementSettings";
import { HooksManagementSettings } from "./pages/HooksManagementSettings";
import {
  DataExportSettings,
  TelemetrySettings,
  UpdateSettings,
} from "./pages/DataPrivacyUpdateSettings";

export function SettingsPage({
  onOpenWorkspace,
  page,
  runtime,
}: {
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  page: SettingsPageDefinition;
  runtime: AppServerRuntimeController;
}) {
  const t = useT();
  const content = (() => {
    switch (page.id) {
      case "general":
        return <GeneralPreferencesSettings onOpenWorkspace={onOpenWorkspace} runtime={runtime} />;
      case "appearance":
        return <AppearancePreferencesSettings />;
      case "keyboard":
        return <KeyboardPreferencesSettings />;
      case "models":
        return (
          <div className="settings-form-surface">
            <ModelProviderSettings runtime={runtime} />
            <ProviderRuntimeRestartCard runtime={runtime} />
            <ProviderModelIntelligence runtime={runtime} />
            <ProviderSecretsSummary runtime={runtime} />
          </div>
        );
      case "permissions":
        return <PermissionsPreferencesSettings runtime={runtime} />;
      case "mcp":
        return <McpManagementSettings runtime={runtime} />;
      case "plugins":
        return <PluginsSettings runtime={runtime} />;
      case "bots":
        return <BotManagementSettings runtime={runtime} />;
      case "hooks":
        return <HooksManagementSettings runtime={runtime} />;
      case "harmony":
        return <HarmonySettingsPanel runtime={runtime} />;
      case "openharmonyDocs":
        return <DocsSettingsPanel runtime={runtime} />;
      case "skills":
        return <SkillsSettings runtime={runtime} />;
      case "data":
        return <DataExportSettings runtime={runtime} />;
      case "telemetry":
        return <TelemetrySettings runtime={runtime} />;
      case "updates":
        return <UpdateSettings runtime={runtime} />;
      case "licenses":
        return <LicenseTelemetrySettingsPanel mode="licenses" runtime={runtime} />;
      case "version":
        return <VersionSettingsPanel mode="version" runtime={runtime} />;
      default:
        return (
          <section className="settings-field-group settings-empty-page">
            <span className="settings-empty-page-icon"><SettingsPageIcon pageId={page.id} size={22} /></span>
            <h2>{settingsPageLabel(page, t)}</h2>
            <p>{settingsPageDescription(page, t)}</p>
          </section>
        );
    }
  })();

  return (
    <article className="settings-page" data-settings-tone={settingsToneForPage(page.id)}>
      <header className="settings-page-hero">
        <span className="settings-page-hero-orb settings-page-hero-orb--one" aria-hidden="true" />
        <span className="settings-page-hero-orb settings-page-hero-orb--two" aria-hidden="true" />
        <div className="settings-page-hero-icon"><SettingsPageIcon pageId={page.id} size={25} strokeWidth={1.7} /></div>
        <div className="settings-page-hero-copy">
          <span className="settings-page-eyebrow">HCode Control Center</span>
          <h1>{settingsPageLabel(page, t)}</h1>
          <p>{settingsPageDescription(page, t)}</p>
        </div>
      </header>
      <div className="settings-page-body">{content}</div>
    </article>
  );
}
