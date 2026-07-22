import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useI18n, useT } from "../i18n/i18n";
import { HCodeBrandMark } from "../layout/HCodeBrandMark";
import { WindowControls } from "../layout/WindowControls";
import { settingsSections } from "./settingsCatalog";
import { settingsPageDescription, settingsPageLabel, settingsSectionLabel } from "./settingsCatalogI18n";
import { SettingsPage } from "./SettingsPage";
import type { SettingsPageDefinition, SettingsPageId } from "./settingsTypes";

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

  return (
    <section className="settings-window">
      <header className={`app-titlebar secondary-titlebar${runtime.connection.desktopRuntime?.platform === "darwin" ? " is-macos" : ""}`}>
        <div className="app-title">HCode · {t("settings.title")}</div>
        <WindowControls />
      </header>
      <div className="settings-center">
        <nav className="settings-nav" aria-label={t("settings.title")}>
          <div className="settings-brand">
            <HCodeBrandMark className="settings-brand-mark" decorative />
            <div>
              <strong>HCode · {t("settings.title")}</strong>
              <span>{t("settings.section.personal")}</span>
            </div>
          </div>
          <button className="settings-back" type="button" onClick={onBackToWorkspace}>← HCode</button>
          <label className="settings-search">
            <Search size={15} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`${t("settings.title")}…`} />
          </label>
          {visibleSections.map((section) => (
            <div key={section.id} className="settings-section">
              <h2>{settingsSectionLabel(section, t)}</h2>
              {section.pages.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  aria-pressed={activePage === item.id}
                  title={settingsPageDescription(item, t)}
                >
                  {settingsPageLabel(item, t)}
                </button>
              ))}
            </div>
          ))}
          {visibleSections.length === 0 ? <p className="settings-search-empty">{t("common.error")}: {query}</p> : null}
        </nav>
        <div className="settings-content" role="region" aria-label={t("settings.title")}>
          <SettingsPage onOpenWorkspace={onOpenWorkspace} page={page} runtime={runtime} />
        </div>
      </div>
    </section>
  );
}
