import { useEffect, useState } from "react";
import { parseHCodeDeepLink } from "./app-server/deepLinks";
import { useAppServerRuntime } from "./app-server/useAppServerRuntime";
import { AppShell } from "./features/layout/AppShell";
import { ProviderOnboarding } from "./features/settings/ProviderOnboarding";
import { SettingsCenter } from "./features/settings/SettingsCenter";

export default function App() {
  const [view, setView] = useState<"settings" | "workspace">("workspace");
  const [workspaceCwdOverride, setWorkspaceCwdOverride] = useState<string | null>(null);
  const [workspaceViewOverride, setWorkspaceViewOverride] = useState<string | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const runtime = useAppServerRuntime(workspaceCwdOverride ?? undefined);
  const latestDeepLink = runtime.connection.desktopRuntime?.pendingDeepLinks.at(-1) ?? null;
  const deepLinkTarget = latestDeepLink ? parseHCodeDeepLink(latestDeepLink) : null;
  const settingsPageFromDeepLink = deepLinkTarget?.type === "settings" ? deepLinkTarget.pageId : null;
  const workspaceViewFromDeepLink = deepLinkTarget?.type === "workspace" ? deepLinkTarget.view : null;
  const needsProviderOnboarding = runtime.connection.status === "connected"
    && runtime.providerConfig
    && !runtime.providerConfig.exists
    && !onboardingDismissed;

  useEffect(() => {
    if (deepLinkTarget?.type === "settings") {
      setView("settings");
      return;
    }

    if (deepLinkTarget?.type === "workspace" || deepLinkTarget?.type === "thread") {
      setView("workspace");
      if (deepLinkTarget.type === "workspace") {
        setWorkspaceCwdOverride(deepLinkTarget.cwd);
        setWorkspaceViewOverride(deepLinkTarget.view);
      }
    }
  }, [deepLinkTarget?.type, latestDeepLink]);

  useEffect(() => {
    return window.hcodeDesktop?.onMenuCommand?.((command) => {
      if (command === "openSettings") {
        setView("settings");
        return;
      }
      if (command === "openWorkspace") {
        setView("workspace");
        return;
      }
      if (command === "newThread") {
        setView("workspace");
        void runtime.startThread();
        return;
      }
      if (command === "refreshRuntime") {
        runtime.refresh();
        return;
      }
      if (command.startsWith("view:")) {
        setWorkspaceViewOverride(command.slice(5));
        setView("workspace");
      }
    });
  }, [runtime]);

  function openWorkspace(cwd: string | null, nextView = "projects") {
    if (cwd?.trim()) {
      setWorkspaceCwdOverride(cwd.trim());
    }
    setWorkspaceViewOverride(nextView);
    setView("workspace");
  }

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
    <AppShell
      initialView={workspaceViewOverride ?? workspaceViewFromDeepLink}
      onOpenWorkspace={openWorkspace}
      runtime={runtime}
      onOpenSettings={() => setView("settings")}
    />
  ) : (
    <SettingsCenter
      initialPage={settingsPageFromDeepLink}
      runtime={runtime}
      onBackToWorkspace={() => setView("workspace")}
    />
  );
}
