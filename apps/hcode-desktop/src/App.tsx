import { useEffect, useState } from "react";
import { parseHCodeDeepLink } from "./app-server/deepLinks";
import { useAppServerRuntime } from "./app-server/useAppServerRuntime";
import { AppShell } from "./features/layout/AppShell";
import { ProviderOnboarding } from "./features/settings/ProviderOnboarding";
import { SettingsCenter } from "./features/settings/SettingsCenter";

const recentWorkspaceStorageKey = "hcode.desktop.recentWorkspace";
const recentWorkspacesStorageKey = "hcode.desktop.recentWorkspaces";

function normalizeWorkspaceList(values: string[]) {
  const unique: string[] = [];
  for (const value of values) {
    const normalized = value.trim();
    if (!normalized) {
      continue;
    }
    const existingIndex = unique.indexOf(normalized);
    if (existingIndex !== -1) {
      unique.splice(existingIndex, 1);
    }
    unique.unshift(normalized);
  }
  return unique.slice(0, 8);
}

function readRecentWorkspace() {
  try {
    return window.localStorage.getItem(recentWorkspaceStorageKey)?.trim() || null;
  } catch {
    return null;
  }
}

function readRecentWorkspaces() {
  try {
    const raw = window.localStorage.getItem(recentWorkspacesStorageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return normalizeWorkspaceList(parsed.filter((value): value is string => typeof value === "string"));
      }
    }
  } catch {
    // Ignore storage parse issues and fall back to the single-workspace key.
  }

  const singleWorkspace = readRecentWorkspace();
  return singleWorkspace ? [singleWorkspace] : [];
}

function storeRecentWorkspace(cwd: string) {
  try {
    window.localStorage.setItem(recentWorkspaceStorageKey, cwd);
    const nextWorkspaces = normalizeWorkspaceList([cwd, ...readRecentWorkspaces()]);
    window.localStorage.setItem(recentWorkspacesStorageKey, JSON.stringify(nextWorkspaces));
  } catch {
    // The selected workspace remains active for the current desktop session.
  }
}

export default function App() {
  const [view, setView] = useState<"settings" | "workspace">("workspace");
  const [workspaceCwdOverride, setWorkspaceCwdOverride] = useState<string | null>(readRecentWorkspace);
  const [recentWorkspaces, setRecentWorkspaces] = useState<string[]>(readRecentWorkspaces);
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
        const cwd = deepLinkTarget.cwd?.trim() || null;
        setWorkspaceCwdOverride(cwd);
        if (cwd) {
          storeRecentWorkspace(cwd);
          setRecentWorkspaces(readRecentWorkspaces());
        }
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
      recentWorkspaces={recentWorkspaces}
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
