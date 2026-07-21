import { useEffect, type ReactNode } from "react";
import { applyDesktopSettings, readDesktopSettings } from "./desktopSettings";
import "./settingsUserConfiguration.css";

const updateCheckSessionKey = "hcode.desktop.updateCheck.completed";

export function SettingsBootstrap({ children }: { children: ReactNode }) {
  useEffect(() => {
    let cancelled = false;
    void readDesktopSettings().then(async (settings) => {
      if (cancelled) return;
      applyDesktopSettings(settings);
      if (!settings.updates.autoCheck || !settings.updates.manifestUrl || sessionStorage.getItem(updateCheckSessionKey)) return;
      sessionStorage.setItem(updateCheckSessionKey, "1");
      try {
        const result = await window.hcodeDesktop?.updateCheck?.({ channel: settings.updates.channel, manifestUrl: settings.updates.manifestUrl });
        if (!result || result.status !== "available") return;
        await window.hcodeDesktop?.notify?.({
          title: `HCode ${result.latestVersion} 可更新`,
          body: settings.updates.autoDownload ? "正在后台下载并校验更新包。" : "请在设置 > 更新中查看。",
        });
        if (settings.updates.autoDownload && result.artifact) {
          const downloaded = await window.hcodeDesktop?.updateDownload?.(result.artifact);
          if (downloaded?.path) {
            await window.hcodeDesktop?.notify?.({ title: "HCode 更新包已就绪", body: "更新包已下载并通过 SHA-512 校验，可在设置中安装。" });
          }
        }
      } catch (error) {
        console.warn(`[hcode-settings] automatic update check failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
    const unsubscribe = window.hcodeDesktop?.onDesktopSettingsChanged?.((settings) => applyDesktopSettings(settings)) ?? (() => undefined);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return children;
}
