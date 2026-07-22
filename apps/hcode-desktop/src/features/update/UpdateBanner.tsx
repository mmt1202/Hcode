import { useT } from "../i18n/i18n";
import { useUpdater } from "./useUpdater";

export function UpdateBanner({ onOpenUpdates }: { onOpenUpdates: () => void }) {
  const t = useT();
  const updater = useUpdater();
  const status = updater.status;

  if (["idle", "checking", "notConfigured", "upToDate"].includes(status.kind)) return null;

  const text = status.kind === "available"
    ? t("settings.update.available", { version: status.info.latestVersion ?? "" })
    : status.kind === "downloading"
      ? t("settings.update.downloading", { received: status.received, total: status.total || "?" })
      : status.kind === "verifying"
        ? t("settings.update.verifying")
        : status.kind === "downloaded"
          ? t("settings.update.downloaded")
          : status.kind === "installing"
            ? t("settings.update.installing")
            : status.kind === "done"
              ? "安装程序已启动"
              : status.message;

  return <aside className={`hcode-update-banner hcode-update-banner--${status.kind}`} role={status.kind === "error" ? "alert" : "status"}>
    <span>{text}</span>
    {status.kind === "downloading" && status.total > 0 ? <progress max={status.total} value={status.received} /> : null}
    <div className="hcode-update-banner__actions">
      {status.kind === "available" && status.info.artifact ? <button type="button" onClick={() => void updater.download(status.info)}>{t("settings.update.download")}</button> : null}
      {status.kind === "downloaded" ? <button type="button" onClick={() => void updater.install()}>{t("settings.update.install")}</button> : null}
      <button type="button" onClick={onOpenUpdates}>详情</button>
      {status.kind === "error" || status.kind === "done" ? <button type="button" onClick={updater.reset}>{t("common.close")}</button> : null}
    </div>
  </aside>;
}
