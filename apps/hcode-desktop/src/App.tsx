import { useState } from "react";
import { useAppServerRuntime } from "./app-server/useAppServerRuntime";
import { AppShell } from "./features/layout/AppShell";
import { ProviderOnboarding } from "./features/settings/ProviderOnboarding";
import { SettingsCenter } from "./features/settings/SettingsCenter";

export default function App() {
  const [view, setView] = useState<"settings" | "workspace">("workspace");
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const runtime = useAppServerRuntime();
  const needsProviderOnboarding = runtime.connection.status === "connected"
    && runtime.providerConfig
    && !runtime.providerConfig.exists
    && !onboardingDismissed;

  if (needsProviderOnboarding) {
    return (
      <ProviderOnboarding
        runtime={runtime}
        onContinue={() => {
          setOnboardingDismissed(true);
          setView("workspace");
        }}
      />
    );
  }

  return view === "workspace" ? (
    <AppShell runtime={runtime} onOpenSettings={() => setView("settings")} />
  ) : (
    <SettingsCenter runtime={runtime} onBackToWorkspace={() => setView("workspace")} />
  );
}
