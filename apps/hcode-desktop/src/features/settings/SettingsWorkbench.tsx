import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SettingsPageId } from "./settingsTypes";
import {
  defaultScopeForPage,
  SETTINGS_SCOPE_LABELS,
  supportedScopesForPage,
  type SettingsScope,
} from "./settingsSchema";

const advancedModeStorageKey = "hcode.settings.advancedMode";

type SettingsWorkbenchValue = {
  activePage: SettingsPageId;
  activeScope: SettingsScope;
  advancedMode: boolean;
  supportedScopes: SettingsScope[];
  setActiveScope: (scope: SettingsScope) => void;
  setAdvancedMode: (enabled: boolean) => void;
};

const SettingsWorkbenchContext = createContext<SettingsWorkbenchValue | null>(null);

function readAdvancedMode(): boolean {
  try {
    return window.localStorage.getItem(advancedModeStorageKey) === "1";
  } catch {
    return false;
  }
}

export function SettingsWorkbenchProvider({ activePage, children }: {
  activePage: SettingsPageId;
  children: ReactNode;
}) {
  const scopes = useMemo(() => supportedScopesForPage(activePage), [activePage]);
  const [activeScope, setActiveScopeState] = useState<SettingsScope>(() => defaultScopeForPage(activePage));
  const [advancedMode, setAdvancedModeState] = useState(readAdvancedMode);

  useEffect(() => {
    if (!scopes.includes(activeScope)) setActiveScopeState(defaultScopeForPage(activePage));
  }, [activePage, activeScope, scopes]);

  function setActiveScope(scope: SettingsScope) {
    if (scopes.includes(scope)) setActiveScopeState(scope);
  }

  function setAdvancedMode(enabled: boolean) {
    setAdvancedModeState(enabled);
    try {
      window.localStorage.setItem(advancedModeStorageKey, enabled ? "1" : "0");
    } catch {
      // Private or restricted renderer storage must not block settings usage.
    }
  }

  const value = useMemo<SettingsWorkbenchValue>(() => ({
    activePage,
    activeScope,
    advancedMode,
    supportedScopes: scopes,
    setActiveScope,
    setAdvancedMode,
  }), [activePage, activeScope, advancedMode, scopes]);

  return (
    <SettingsWorkbenchContext.Provider value={value}>
      <div
        className="settings-workbench"
        data-settings-advanced={advancedMode ? "true" : "false"}
        data-settings-scope={activeScope}
      >
        {children}
      </div>
    </SettingsWorkbenchContext.Provider>
  );
}

export function useSettingsWorkbench(): SettingsWorkbenchValue {
  const value = useContext(SettingsWorkbenchContext);
  if (!value) throw new Error("useSettingsWorkbench must be used inside SettingsWorkbenchProvider");
  return value;
}

export function SettingsWorkbenchToolbar() {
  const {
    activeScope,
    advancedMode,
    setActiveScope,
    setAdvancedMode,
    supportedScopes,
  } = useSettingsWorkbench();

  return (
    <div className="settings-workbench-toolbar" aria-label="设置上下文">
      <div className="settings-workbench-scope">
        <span>作用域</span>
        <div className="settings-workbench-scope-options">
          {supportedScopes.map((scope) => (
            <button
              aria-pressed={activeScope === scope}
              key={scope}
              type="button"
              onClick={() => setActiveScope(scope)}
            >
              {SETTINGS_SCOPE_LABELS[scope]}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-workbench-mode" role="group" aria-label="设置显示模式">
        <button aria-pressed={!advancedMode} type="button" onClick={() => setAdvancedMode(false)}>普通</button>
        <button aria-pressed={advancedMode} type="button" onClick={() => setAdvancedMode(true)}>高级</button>
      </div>
    </div>
  );
}
