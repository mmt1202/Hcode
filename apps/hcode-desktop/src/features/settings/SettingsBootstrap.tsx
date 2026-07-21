import { useEffect, type ReactNode } from "react";
import { applyDesktopSettings, readDesktopSettings } from "./desktopSettings";
import "./settingsUserConfiguration.css";

export function SettingsBootstrap({ children }: { children: ReactNode }) {
  useEffect(() => {
    let cancelled = false;
    void readDesktopSettings().then((settings) => {
      if (!cancelled) applyDesktopSettings(settings);
    });
    const unsubscribe = window.hcodeDesktop?.onDesktopSettingsChanged?.((settings) => applyDesktopSettings(settings)) ?? (() => undefined);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return children;
}
