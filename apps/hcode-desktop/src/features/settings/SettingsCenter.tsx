import { ChevronLeft, Search, Server, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useI18n, useT } from "../i18n/i18n";
import { HCodeBrandMark } from "../layout/HCodeBrandMark";
import { WindowControls } from "../layout/WindowControls";
import { settingsSections } from "./settingsCatalog";
import { settingsPageDescription, settingsPageLabel, settingsSectionLabel } from "./settingsCatalogI18n";
import { SettingsPage } from "./SettingsPage";
import type { SettingsPageDefinition, SettingsPageId } from "./settingsTypes";
import { SettingsPageIcon, settingsToneForPage } from "./settingsVisuals";

function findPage(pageId: SettingsPageId): SettingsPageDefinition {
  const page = settingsSections.flatMap((section) => section.pages).find((item) => item.id === pageId);
  if (!page) throw new Error(`Unknown settings page: ${pageId}`);
  return page;
}

const allSettingsPages = settingsSections.flatMap((section) => section.pages);

export function SettingsCenter({
  initialPage,
  onBackToWorkspace,
  onOpenWorkspace,
  runtime,
}: {
  initialPage?: string | null;
  onBackToWorkspace: () => void;
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  runtime: AppServerRuntimeController;
}) {
  const t = useT();
  const { locale } = useI18n();
  const initialSettingsPage = settingsSections.some((section) => section.pages.some((item) => item.id === initialPage))
    ? initialPage as SettingsPageId
    : "models";
  const [activePage, setActivePage] = useState<SettingsPageId>(initialSettingsPage);
  const [query, setQuery] = useState("");
  const page = findPage(activePage);
  const visibleSections = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase(locale);
    if (!normalized) return settingsSections;
    return settingsSections
      .map((section) => ({
        ...section,
        pages: section.pages.filter((item) => [
          settingsSectionLabel(section, t),
          settingsPageLabel(item, t),
          settingsPageDescription(item, t),
        ].join(" ").toLocaleLowerCase(locale).includes(normalized)),
      }))
      .filter((section) => section.pages.length > 0);
  }, [locale, query, t]);

  useEffect(() => {
    if (allSettingsPages.some((item) => item.id === initialPage)) setActivePage(initialPage as SettingsPageId);
  }, [initialPage]);

  const runtimeState = runtime.connection.status;
  const runtimeLabel = runtimeState === "error"
    ? "Runtime 异常"
    : runtimeState === "connecting"
      ? "正在连接"
      : runtime.connection.userAgent || "Runtime 已连接";

  return (
    <section className="settings-window" data-settings-tone={settingsToneForPage(activePage)}>
      <header className={`app-titlebar secondary-titlebar settings-titlebar${runtime.connection.desktopRuntime?.platform === "darwin" ? " is-macos" : ""}`}>
        <div className="settings-titlebar-brand">
          <HCodeBrandMark className="settings-titlebar-logo" decorative />
          <span>HCode Control Center</span>
        </div>
        <div className="app-title">{settingsPageLabel(page, t)}</div>
        <WindowControls />
      </header>
      <div className="settings-center">
        <nav className="settings-nav" aria-label={t("settings.title")}>
          <div className="settings-brand">
            <span className="settings-brand-halo" aria-hidden="true" />
            <HCodeBrandMark className="settings-brand-mark" decorative />
            <div>
              <strong>HCode</strong>
              <span>{t("settings.title")}</span>
            </div>
            <span className={`settings-runtime-indicator is-${runtimeState}`} title={runtimeLabel}>
              <Server size={13} />
            </span>
          </div>

          <button className="settings-back" type="button" onClick={onBackToWorkspace}>
            <ChevronLeft size={16} />
            <span>返回工作区</span>
          </button>

          <label className="settings-search">
            <Search size={15} />
            <input
              aria-label="搜索设置"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索设置、能力或集成"
            />
            {query ? <button aria-label="清除搜索" onClick={() => setQuery("")} type="button"><X size={13} /></button> : null}
          </label>

          <div className="settings-nav-scroll">
            {visibleSections.map((section) => (
              <div key={section.id} className="settings-section">
                <h2>{settingsSectionLabel(section, t)}</h2>
                <div className="settings-section-items">
                  {section.pages.map((item) => (
                    <button
                      className="settings-nav-item"
                      key={item.id}
                      type="button"
                      onClick={() => setActivePage(item.id)}
                      aria-pressed={activePage === item.id}
                      title={settingsPageDescription(item, t)}
                    >
                      <span className="settings-nav-item-icon"><SettingsPageIcon pageId={item.id} size={17} /></span>
                      <span className="settings-nav-item-copy">
                        <strong>{settingsPageLabel(item, t)}</strong>
                        <small>{settingsPageDescription(item, t)}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {visibleSections.length === 0 ? (
              <div className="settings-search-empty">
                <Search size={22} />
                <strong>没有匹配的设置</strong>
                <span>尝试搜索“模型”“快捷键”或“MCP”。</span>
              </div>
            ) : null}
          </div>

          <div className={`settings-runtime-card is-${runtimeState}`}>
            <span className="settings-runtime-card-icon"><Server size={15} /></span>
            <div><strong>{runtimeLabel}</strong><small>{runtime.connection.desktopRuntime?.appVersion ?? "Desktop Runtime"}</small></div>
          </div>
        </nav>
        <div className="settings-content" role="region" aria-label={t("settings.title")}>
          <SettingsPage onOpenWorkspace={onOpenWorkspace} page={page} runtime={runtime} />
        </div>
      </div>
    </section>
  );
}
