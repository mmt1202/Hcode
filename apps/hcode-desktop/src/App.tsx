import { useEffect, useRef, useState } from "react";
import { parseHCodeDeepLink } from "./app-server/deepLinks";
import { useAppServerRuntime } from "./app-server/useAppServerRuntime";
import { useWorkspaceThreadRuntime } from "./app-server/useWorkspaceThreadRuntime";
import { useBotGatewayRuntime } from "./features/bots/useBotGatewayRuntime";
import { ComposerModelExperience } from "./features/composer/ComposerModelExperience";
import { AppShell } from "./features/layout/AppShell";
import {
  readRecentWorkspace,
  readRecentWorkspaces,
  storeRecentWorkspace,
} from "./features/layout/recentWorkspaces";
import { ProviderOnboarding } from "./features/settings/ProviderOnboarding";
import { SettingsCenter } from "./features/settings/SettingsCenter";
import { readDesktopSettings } from "./features/settings/desktopSettings";
import { UpdateBanner } from "./features/update/UpdateBanner";

export default function App() {
  const [view, setView] = useState<"settings" | "workspace">("workspace");
  const [workspaceCwdOverride, setWorkspaceCwdOverride] = useState<string | null>(readRecentWorkspace);
  const [recentWorkspaces, setRecentWorkspaces] = useState<string[]>(readRecentWorkspaces);
  const [workspaceViewOverride, setWorkspaceViewOverride] = useState<string | null>(null);
  const [settingsPageOverride, setSettingsPageOverride] = useState<string | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const rawRuntime = useAppServerRuntime(workspaceCwdOverride ?? undefined);
  const runtime = useWorkspaceThreadRuntime(rawRuntime, {
    activeWorkspace: workspaceCwdOverride,
    onOpenWorkspace: openWorkspace,
  });
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;
  useBotGatewayRuntime(runtime);
  const latestDeepLink = runtime.connection.desktopRuntime?.pendingDeepLinks.at(-1) ?? null;
  const deepLinkTarget = latestDeepLink ? parseHCodeDeepLink(latestDeepLink) : null;
  const settingsPageFromDeepLink = deepLinkTarget?.type === "settings" ? deepLinkTarget.pageId : null;
  const workspaceViewFromDeepLink = deepLinkTarget?.type === "workspace" ? deepLinkTarget.view : null;
  const needsProviderOnboarding = runtime.connection.status === "connected"
    && runtime.providerConfig
    && !runtime.providerConfig.exists
    && !onboardingDismissed;

  useEffect(() => {
    let cancelled = false;
    void readDesktopSettings().then((settings) => {
      if (cancelled) return;
      const recentWorkspace = readRecentWorkspace();
      const configuredDefault = settings.general.defaultWorkspace.trim() || null;
      const startupWorkspace = settings.general.openLastWorkspace && recentWorkspace ? recentWorkspace : configuredDefault;
      setWorkspaceCwdOverride(startupWorkspace);
      if (startupWorkspace) {
        storeRecentWorkspace(startupWorkspace);
        setRecentWorkspaces(readRecentWorkspaces());
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (deepLinkTarget?.type === "settings") {
      setSettingsPageOverride(deepLinkTarget.pageId);
      setView("settings");
      return;
    }
    if (deepLinkTarget?.type === "workspace") {
      setView("workspace");
      const cwd = deepLinkTarget.cwd?.trim() || null;
      setWorkspaceCwdOverride(cwd);
      if (cwd) {
        storeRecentWorkspace(cwd);
        setRecentWorkspaces(readRecentWorkspaces());
      }
      setWorkspaceViewOverride(deepLinkTarget.view);
      return;
    }
    if (deepLinkTarget?.type === "thread") {
      setView("workspace");
      setWorkspaceViewOverride("transcript");
      if (runtime.connection.status === "connected") {
        void runtimeRef.current.selectThread(deepLinkTarget.threadId).catch((error) => {
          console.error("[hcode] failed to open thread deep link", error);
        });
      }
    }
  }, [deepLinkTarget?.type, latestDeepLink, runtime.connection.status]);

  useEffect(() => {
    const openSettings = (event: Event) => {
      const page = (event as CustomEvent<string | null>).detail;
      setSettingsPageOverride(typeof page === "string" && page.trim() ? page : null);
      setView("settings");
    };
    window.addEventListener("hcode:openSettings", openSettings);
    return () => window.removeEventListener("hcode:openSettings", openSettings);
  }, []);

  useEffect(() => {
    const openSettings = (event: Event) => {
      const page = (event as CustomEvent<string | null>).detail;
      setSettingsPageOverride(typeof page === "string" && page.trim() ? page : null);
      setView("settings");
    };
    window.addEventListener("hcode:openSettings", openSettings);
    return () => window.removeEventListener("hcode:openSettings", openSettings);
  }, []);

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
        setWorkspaceViewOverride("transcript");
        void runtimeRef.current.startThread();
        return;
      }
      if (command === "refreshRuntime") {
        runtimeRef.current.refresh();
        return;
      }
      if (command === "commandPalette") {
        setView("workspace");
        window.dispatchEvent(new Event("hcode:commandPalette"));
        return;
      }
      if (command.startsWith("view:")) {
        setWorkspaceViewOverride(command.slice(5));
        setView("workspace");
      }
    });
  }, []);

  function openWorkspace(cwd: string | null, nextView = "transcript") {
    if (cwd?.trim()) {
      const workspaceRoot = cwd.trim();
      setWorkspaceCwdOverride(workspaceRoot);
      storeRecentWorkspace(workspaceRoot);
      setRecentWorkspaces(readRecentWorkspaces());
    }
    setWorkspaceViewOverride(nextView);
    setView("workspace");
  }

  if (needsProviderOnboarding) {
    return (
      <ProviderOnboarding
        runtime={runtime}
        onContinue={(cwd) => {
          if (cwd?.trim()) {
            const workspaceRoot = cwd.trim();
            setWorkspaceCwdOverride(workspaceRoot);
            storeRecentWorkspace(workspaceRoot);
            setRecentWorkspaces(readRecentWorkspaces());
          }
          setOnboardingDismissed(true);
          setWorkspaceViewOverride("transcript");
          setView("workspace");
        }}
      />
    );
  }

  return <>
    <UpdateBanner onOpenUpdates={() => {
      setSettingsPageOverride("updates");
      setView("settings");
    }} />
    {view === "workspace" ? <ComposerModelExperience
      runtime={runtime}
      onOpenModelSettings={() => {
        setSettingsPageOverride("models");
        setView("settings");
      }}
    /> : null}
    {view === "workspace" ? (
      <AppShell
        initialView={workspaceViewOverride ?? workspaceViewFromDeepLink}
        onOpenWorkspace={openWorkspace}
        recentWorkspaces={recentWorkspaces}
        runtime={runtime}
        onOpenSettings={() => setView("settings")}
      />
    ) : (
      <SettingsCenter
        initialPage={settingsPageOverride ?? settingsPageFromDeepLink}
        onOpenWorkspace={openWorkspace}
        runtime={runtime}
        onBackToWorkspace={() => setView("workspace")}
      />
    )}
  </>;
}
