import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { LocaleProvider } from "./features/i18n/i18n";
import { SettingsBootstrap } from "./features/settings/SettingsBootstrap";
import { UpdaterProvider } from "./features/update/useUpdater";
import "./styles.css";
import "./styles/tokens.css";
import "./styles/shell.css";
import "./styles/timeline.css";
import "./styles/composer.css";
import "./ui/controls/controls.css";
import "./features/appearance/conversationWidth.css";
import "./features/shell/shellFrame.css";
import "./features/sidebar/sidebar.css";
import "./features/timeline/timeline.css";
import "./features/settings/reasonixSettingsMigration.css";
import "./features/settings/settingsVisualRefresh.css";
import "./features/settings/appearanceSettings.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LocaleProvider>
      <UpdaterProvider>
        <SettingsBootstrap>
          <App />
        </SettingsBootstrap>
      </UpdaterProvider>
    </LocaleProvider>
  </React.StrictMode>,
);
