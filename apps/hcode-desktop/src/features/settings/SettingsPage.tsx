import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useT } from "../i18n/i18n";
import { settingsPageDescription, settingsPageLabel } from "./settingsCatalogI18n";
import type { SettingsPageDefinition } from "./settingsTypes";
import { ModelProviderSettings } from "./pages/ModelProviderSettings";
import { ProviderModelIntelligence } from "./pages/ProviderModelIntelligence";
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
          <section className="settings-field-group">
            <h2>{settingsPageLabel(page, t)}</h2>
            <p>{settingsPageDescription(page, t)}</p>
          </section>
        );
    }
  })();

  return (
    <article className="settings-page">
      <header>
        <h1>{settingsPageLabel(page, t)}</h1>
        <p>{settingsPageDescription(page, t)}</p>
      </header>
      {content}
    </article>
  );
}
