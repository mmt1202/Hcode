import { useEffect, type ReactNode } from "react";
import { onSystemThemeChanged } from "../appearance/theme";
import { useUpdater } from "../update/useUpdater";
import { applyDesktopSettings, readDesktopSettings, type DesktopUserSettings } from "./desktopSettings";
import "./settingsUserConfiguration.css";

const updateCheckSessionKey = "hcode.desktop.updateCheck.completed";

export function SettingsBootstrap({ children }: { children: ReactNode }) {
  const updater = useUpdater();

  useEffect(() => {
    let cancelled = false;
    let currentSettings: DesktopUserSettings | null = null;
    void readDesktopSettings().then(async (settings) => {
      if (cancelled) return;
      currentSettings = settings;
      applyDesktopSettings(settings);
      if (!settings.updates.autoCheck || !settings.updates.manifestUrl || sessionStorage.getItem(updateCheckSessionKey)) return;
      sessionStorage.setItem(updateCheckSessionKey, "1");
      const result = await updater.check({ channel: settings.updates.channel, manifestUrl: settings.updates.manifestUrl });
      if (!result || result.status !== "available") return;
      await window.hcodeDesktop?.notify?.({
        title: `HCode ${result.latestVersion} 可更新`,
        body: settings.updates.autoDownload ? "正在后台下载并校验更新包。" : "请在设置 > 更新中查看。",
      });
      if (settings.updates.autoDownload) await updater.download(result);
    });

    const unsubscribeSettings = window.hcodeDesktop?.onDesktopSettingsChanged?.((settings) => {
      currentSettings = settings;
      applyDesktopSettings(settings);
    }) ?? (() => undefined);
    const unsubscribeTheme = onSystemThemeChanged(() => {
      if (currentSettings?.appearance.theme === "system") applyDesktopSettings(currentSettings);
    });

    return () => {
      cancelled = true;
      unsubscribeSettings();
      unsubscribeTheme();
    };
  }, [updater.check, updater.download]);

  return children;
}
