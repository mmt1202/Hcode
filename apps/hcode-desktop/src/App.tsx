import { useState } from "react";
import { useAppServerRuntime } from "./app-server/useAppServerRuntime";
import { AppShell } from "./features/layout/AppShell";
import { SettingsCenter } from "./features/settings/SettingsCenter";

export default function App() {
  const [view, setView] = useState<"settings" | "workspace">("workspace");
  const runtime = useAppServerRuntime();

  return view === "workspace" ? (
    <AppShell runtime={runtime} onOpenSettings={() => setView("settings")} />
  ) : (
    <SettingsCenter runtime={runtime} onBackToWorkspace={() => setView("workspace")} />
  );
}
