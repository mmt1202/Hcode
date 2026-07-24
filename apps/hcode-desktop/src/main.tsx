import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { LocaleProvider } from "./features/i18n/i18n";
import {
  applyDesktopSettings,
  cloneDesktopSettingsDefaults,
  readDesktopSettings,
  type DesktopUserSettings,
} from "./features/settings/desktopSettings";
import { SettingsBootstrap } from "./features/settings/SettingsBootstrap";
import { UpdaterProvider } from "./features/update/useUpdater";
import "./styles.css";
import "./styles/tokens.css";
import "./styles/shell.css";
import "./styles/timeline.css";
import "./styles/composer.css";
import "./features/composer/composerExperience.css";
import "./features/composer/composerExperiencePatches.css";
import "./features/composer/composerModelReasoningControls.css";
import "./features/composer/composerOrchestration.css";
import "./ui/controls/controls.css";
import "./features/appearance/conversationWidth.css";
import "./features/shell/shellFrame.css";
import "./features/sidebar/sidebar.css";
import "./features/sidebar/projectSidebarActions.css";
import "./features/timeline/timeline.css";
import "./features/settings/reasonixSettingsMigration.css";
import "./features/settings/settingsVisualRefresh.css";
import "./features/settings/appearanceSettings.css";
import "./features/settings/settingsVisualPatches.css";
import "./features/settings/settingsWorkbench.css";
import "./features/settings/settingsSaveBar.css";
import "./features/settings/settingsDiagnostics.css";
import "./features/settings/settingsExecutionMode.css";
import "./features/settings/settingsModelWorkbench.css";
import "./features/settings/settingsMcpWorkbench.css";
import "./features/settings/settingsSkillsWorkbench.css";
import "./features/settings/settingsNotifications.css";
import "./features/settings/settingsOrigin.css";
import "./ui/select/selectCompact.css";

async function startRenderer() {
  let initialSettings: DesktopUserSettings;
  try {
    initialSettings = await readDesktopSettings();
  } catch (error) {
    console.error("[hcode-desktop] failed to preload desktop settings", error);
    initialSettings = cloneDesktopSettingsDefaults();
  }
  applyDesktopSettings(initialSettings);

  const root = document.getElementById("root");
  if (!root) throw new Error("HCode renderer root is missing");
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <LocaleProvider initialPreference={initialSettings.general.language}>
        <UpdaterProvider>
          <SettingsBootstrap initialSettings={initialSettings}>
            <App />
          </SettingsBootstrap>
        </UpdaterProvider>
      </LocaleProvider>
    </React.StrictMode>,
  );
}

void startRenderer();
