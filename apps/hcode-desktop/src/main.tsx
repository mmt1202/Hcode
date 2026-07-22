import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { SettingsBootstrap } from "./features/settings/SettingsBootstrap";
import "./styles.css";
import "./styles/tokens.css";
import "./styles/shell.css";
import "./styles/timeline.css";
import "./styles/composer.css";
import "./ui/controls/controls.css";
import "./features/shell/shellFrame.css";
import "./features/sidebar/sidebar.css";
import "./features/timeline/timeline.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <SettingsBootstrap>
      <App />
    </SettingsBootstrap>
  </React.StrictMode>,
);
