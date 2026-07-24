import { useEffect, type ReactNode } from "react";
import { onSystemThemeChanged } from "../appearance/theme";
import { useUpdater } from "../update/useUpdater";
import { applyDesktopSettings, readDesktopSettings, type DesktopUserSettings } from "./desktopSettings";
import { sendHCodeNotification } from "./notificationPreferences";
import "./settingsUserConfiguration.css";

const updateCheckSessionKey = "hcode.desktop.updateCheck.completed";

export function SettingsBootstrap({ children, initialSettings }: {
  children: ReactNode;
  initialSettings?: DesktopUserSettings;
}) {
  const updater = useUpdater();

  useEffect(() => {
    let cancelled = false;
    let currentSettings: DesktopUserSettings | null = initialSettings ?? null;

    async function initialize(settings: DesktopUserSettings) {
      if (cancelled) return;
      currentSettings = settings;
      applyDesktopSettings(settings);
      if (!settings.updates.autoCheck || !settings.updates.manifestUrl || sessionStorage.getItem(updateCheckSessionKey)) return;
      sessionStorage.setItem(updateCheckSessionKey, "1");
      const result = await updater.check({ channel: settings.updates.channel, manifestUrl: settings.updates.manifestUrl });
      if (!result || result.status !== "available" || cancelled) return;
      await sendHCodeNotification("updateAvailable", {
        title: `HCode ${result.latestVersion} 可更新`,
        body: settings.updates.autoDownload ? "正在后台下载并校验更新包。" : "请在设置 > 更新中查看。",
      }).catch((error) => {
        console.warn("[hcode-desktop] update notification failed", error);
      });
      if (settings.updates.autoDownload && !cancelled) await updater.download(result);
    }

    if (initialSettings) void initialize(initialSettings);
    else void readDesktopSettings().then(initialize);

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
  }, [initialSettings, updater.check, updater.download]);

  return children;
}
