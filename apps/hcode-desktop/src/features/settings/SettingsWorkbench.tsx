import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import type { SettingsPageId } from "./settingsTypes";
import {
  defaultScopeForPage,
  SETTINGS_RESTART_LABELS,
  SETTINGS_SCOPE_LABELS,
  supportedScopesForPage,
  type SettingsRestartRequirement,
  type SettingsScope,
} from "./settingsSchema";

const advancedModeStorageKey = "hcode.settings.advancedMode";

type SettingsPageController = {
  pageId: SettingsPageId;
  dirty: boolean;
  saving?: boolean;
  validationErrors?: string[];
  restart?: SettingsRestartRequirement;
  save: () => Promise<boolean | void>;
  reset: () => void | Promise<void>;
};

type SettingsWorkbenchValue = {
  activePage: SettingsPageId;
  activeScope: SettingsScope;
  advancedMode: boolean;
  supportedScopes: SettingsScope[];
  activeDirty: boolean;
  activeSaving: boolean;
  activeValidationErrors: string[];
  activeRestart: SettingsRestartRequirement;
  setActiveScope: (scope: SettingsScope) => void;
  setAdvancedMode: (enabled: boolean) => void;
  registerPage: (pageId: SettingsPageId, controller: MutableRefObject<SettingsPageController>) => () => void;
  notifyPageState: () => void;
  saveActivePage: () => Promise<boolean>;
  resetActivePage: () => Promise<void>;
  requestNavigation: () => Promise<boolean>;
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
  const [revision, setRevision] = useState(0);
  const registrations = useRef(new Map<SettingsPageId, MutableRefObject<SettingsPageController>>());

  const notifyPageState = useCallback(() => setRevision((value) => value + 1), []);

  const registerPage = useCallback((pageId: SettingsPageId, controller: MutableRefObject<SettingsPageController>) => {
    registrations.current.set(pageId, controller);
    notifyPageState();
    return () => {
      if (registrations.current.get(pageId) === controller) registrations.current.delete(pageId);
      notifyPageState();
    };
  }, [notifyPageState]);

  const activeController = registrations.current.get(activePage)?.current;
  const activeDirty = Boolean(activeController?.dirty);
  const activeSaving = Boolean(activeController?.saving);
  const activeValidationErrors = activeController?.validationErrors ?? [];
  const activeRestart = activeController?.restart ?? "none";

  useEffect(() => {
    if (!scopes.includes(activeScope)) setActiveScopeState(defaultScopeForPage(activePage));
  }, [activePage, activeScope, scopes]);

  useEffect(() => {
    if (!activeDirty) return;
    const preventClose = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", preventClose);
    return () => window.removeEventListener("beforeunload", preventClose);
  }, [activeDirty]);

  const setActiveScope = useCallback((scope: SettingsScope) => {
    if (!scopes.includes(scope) || scope === activeScope) return;
    void (async () => {
      const controller = registrations.current.get(activePage)?.current;
      if (controller?.dirty) {
        const discard = window.confirm("当前作用域有未保存的更改。放弃这些更改并切换作用域吗？");
        if (!discard) return;
        await controller.reset();
        notifyPageState();
      }
      setActiveScopeState(scope);
    })();
  }, [activePage, activeScope, notifyPageState, scopes]);

  const setAdvancedMode = useCallback((enabled: boolean) => {
    setAdvancedModeState(enabled);
    try {
      window.localStorage.setItem(advancedModeStorageKey, enabled ? "1" : "0");
    } catch {
      // Private or restricted renderer storage must not block settings usage.
    }
  }, []);

  const saveActivePage = useCallback(async () => {
    const controller = registrations.current.get(activePage)?.current;
    if (!controller || !controller.dirty || controller.saving || controller.validationErrors?.length) return false;
    try {
      return (await controller.save()) !== false;
    } finally {
      notifyPageState();
    }
  }, [activePage, notifyPageState]);

  const resetActivePage = useCallback(async () => {
    const controller = registrations.current.get(activePage)?.current;
    if (!controller) return;
    await controller.reset();
    notifyPageState();
  }, [activePage, notifyPageState]);

  const requestNavigation = useCallback(async () => {
    const controller = registrations.current.get(activePage)?.current;
    if (!controller?.dirty) return true;
    const discard = window.confirm("当前页面有未保存的更改。放弃这些更改并继续吗？");
    if (!discard) return false;
    await controller.reset();
    notifyPageState();
    return true;
  }, [activePage, notifyPageState]);

  const value = useMemo<SettingsWorkbenchValue>(() => ({
    activePage,
    activeScope,
    advancedMode,
    supportedScopes: scopes,
    activeDirty,
    activeSaving,
    activeValidationErrors,
    activeRestart,
    setActiveScope,
    setAdvancedMode,
    registerPage,
    notifyPageState,
    saveActivePage,
    resetActivePage,
    requestNavigation,
  }), [
    activePage,
    activeScope,
    activeDirty,
    activeRestart,
    activeSaving,
    activeValidationErrors,
    advancedMode,
    notifyPageState,
    registerPage,
    requestNavigation,
    resetActivePage,
    saveActivePage,
    scopes,
    setActiveScope,
    setAdvancedMode,
    revision,
  ]);

  return (
    <SettingsWorkbenchContext.Provider value={value}>
      <div
        className="settings-workbench"
        data-settings-advanced={advancedMode ? "true" : "false"}
        data-settings-dirty={activeDirty ? "true" : "false"}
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

export function useRegisterSettingsPageState(controller: SettingsPageController) {
  const { notifyPageState, registerPage } = useSettingsWorkbench();
  const controllerRef = useRef(controller);
  controllerRef.current = controller;
  const validationSignature = controller.validationErrors?.join("\u0000") ?? "";

  useEffect(() => registerPage(controller.pageId, controllerRef), [controller.pageId, registerPage]);
  useEffect(() => {
    notifyPageState();
  }, [controller.dirty, controller.restart, controller.saving, notifyPageState, validationSignature]);
}

export function SettingsWorkbenchToolbar({ onOpenDiagnostics }: {
  onOpenDiagnostics?: () => void;
}) {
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
      <div className="settings-workbench-toolbar-actions">
        {advancedMode && onOpenDiagnostics ? (
          <button className="settings-diagnostics-trigger" type="button" onClick={onOpenDiagnostics}>诊断</button>
        ) : null}
        <div className="settings-workbench-mode" role="group" aria-label="设置显示模式">
          <button aria-pressed={!advancedMode} type="button" onClick={() => setAdvancedMode(false)}>普通</button>
          <button aria-pressed={advancedMode} type="button" onClick={() => setAdvancedMode(true)}>高级</button>
        </div>
      </div>
    </div>
  );
}

export function SettingsSaveBar() {
  const {
    activeDirty,
    activeRestart,
    activeSaving,
    activeValidationErrors,
    resetActivePage,
    saveActivePage,
  } = useSettingsWorkbench();

  if (!activeDirty) return null;
  const restartLabel = activeRestart !== "none" ? SETTINGS_RESTART_LABELS[activeRestart] : null;

  return (
    <div className="settings-save-bar" role="status" aria-live="polite">
      <div>
        <strong>有未保存的更改</strong>
        <span>
          {activeValidationErrors.length
            ? `${activeValidationErrors.length} 个问题需要处理`
            : restartLabel ?? "保存后立即生效"}
        </span>
      </div>
      <div className="settings-save-bar-actions">
        <button type="button" disabled={activeSaving} onClick={() => void resetActivePage()}>放弃</button>
        <button
          className="is-primary"
          type="button"
          disabled={activeSaving || activeValidationErrors.length > 0}
          onClick={() => void saveActivePage()}
        >
          {activeSaving ? "正在保存…" : "保存更改"}
        </button>
      </div>
    </div>
  );
}
