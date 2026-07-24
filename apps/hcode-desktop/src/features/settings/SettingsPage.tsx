import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useT } from "../i18n/i18n";
import { settingsPageDescription, settingsPageLabel } from "./settingsCatalogI18n";
import { originInfoForField } from "./settingsOrigin";
import {
  SETTINGS_RESTART_LABELS,
  SETTINGS_SCOPE_LABELS,
  type SettingsFieldDefinition,
} from "./settingsSchema";
import type { SettingsPageDefinition } from "./settingsTypes";
import { SettingsPageIcon, settingsToneForPage } from "./settingsVisuals";
import { useSettingsWorkbench } from "./SettingsWorkbench";
import { PluginsSettings } from "./pages/PluginsSettings";
import { SkillsSettings } from "./pages/SkillsSettings";
import {
  AppearancePreferencesSettings,
  GeneralPreferencesSettings,
} from "./pages/GeneralAppearanceSettings";
import { KeyboardPreferencesSettings } from "./pages/KeyboardSecuritySettings";
import { ModelSettingsWorkbench } from "./pages/ModelSettingsWorkbench";
import { NotificationSettings } from "./pages/NotificationSettings";
import { PermissionsPreferencesSettings } from "./pages/PermissionsPreferencesSettings";
import { McpManagementSettings } from "./pages/McpManagementSettings";
import { BotManagementSettings } from "./pages/BotManagementSettings";
import { HooksManagementSettings } from "./pages/HooksManagementSettings";
import { HarmonyEnvironmentSettings } from "./pages/HarmonyEnvironmentSettings";
import { DocsIndexSettings } from "./pages/DocsIndexSettings";
import { DataGovernanceSettings } from "./pages/DataGovernanceSettings";
import { TelemetryWorkbenchSettings } from "./pages/TelemetryWorkbenchSettings";
import { UpdateWorkbenchSettings } from "./pages/UpdateWorkbenchSettings";
import { LicenseInventorySettings, VersionDiagnosticsSettings } from "./pages/ProductInfoSettings";

export function SettingsPage({
  onOpenWorkspace,
  page,
  runtime,
  selectedField,
}: {
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  page: SettingsPageDefinition;
  runtime: AppServerRuntimeController;
  selectedField?: SettingsFieldDefinition | null;
}) {
  const t = useT();
  const { advancedMode, activeScope } = useSettingsWorkbench();
  const selectedOrigin = originInfoForField(selectedField, runtime.config?.origins);
  const content = (() => {
    switch (page.id) {
      case "general":
        return <GeneralPreferencesSettings onOpenWorkspace={onOpenWorkspace} runtime={runtime} />;
      case "appearance":
        return <AppearancePreferencesSettings />;
      case "keyboard":
        return <KeyboardPreferencesSettings />;
      case "notifications":
        return <NotificationSettings />;
      case "models":
        return <ModelSettingsWorkbench runtime={runtime} selectedFieldId={selectedField?.id} />;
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
        return <HarmonyEnvironmentSettings runtime={runtime} />;
      case "openharmonyDocs":
        return <DocsIndexSettings runtime={runtime} />;
      case "skills":
        return <SkillsSettings runtime={runtime} />;
      case "data":
        return <DataGovernanceSettings runtime={runtime} />;
      case "telemetry":
        return <TelemetryWorkbenchSettings runtime={runtime} />;
      case "updates":
        return <UpdateWorkbenchSettings runtime={runtime} />;
      case "licenses":
        return <LicenseInventorySettings runtime={runtime} />;
      case "version":
        return <VersionDiagnosticsSettings runtime={runtime} />;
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

  const restartLabel = selectedField?.restart && selectedField.restart !== "none"
    ? SETTINGS_RESTART_LABELS[selectedField.restart]
    : null;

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
      <div className="settings-page-body">
        {selectedField ? (
          <section
            className={`settings-field-location${selectedOrigin?.locked ? " is-locked" : ""}`}
            data-search-field-id={selectedField.id}
            tabIndex={-1}
            aria-label={`已定位到 ${selectedField.label}`}
          >
            <div>
              <span>搜索定位</span>
              <strong>{selectedField.label}</strong>
              <p>{selectedField.description}</p>
            </div>
            <div className="settings-field-location-meta">
              <span>当前查看：{SETTINGS_SCOPE_LABELS[activeScope]}</span>
              {selectedOrigin ? <span>{selectedOrigin.locked ? "企业策略锁定" : `实际来源：${selectedOrigin.label}`}</span> : <span>实际来源：默认值或桌面设置</span>}
              {selectedField.advanced ? <span>高级设置</span> : null}
              {restartLabel ? <span>{restartLabel}</span> : null}
              {advancedMode && selectedOrigin?.version ? <code>origin version {selectedOrigin.version}</code> : null}
              {advancedMode && selectedField.configKeys?.length ? <code>{selectedField.configKeys.join(" · ")}</code> : null}
            </div>
          </section>
        ) : null}
        {content}
      </div>
    </article>
  );
}
