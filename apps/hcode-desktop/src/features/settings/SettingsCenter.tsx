import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { settingsSections } from "./settingsCatalog";
import { SettingsPage } from "./SettingsPage";
import type { SettingsPageDefinition, SettingsPageId } from "./settingsTypes";
import { WindowControls } from "../layout/WindowControls";
import { HCodeBrandMark } from "../layout/HCodeBrandMark";

function findPage(pageId: SettingsPageId): SettingsPageDefinition {
  return settingsSections
    .flatMap((section) => section.pages)
    .find((page) => page.id === pageId)!;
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
  const initialSettingsPage = settingsSections
    .some((section) => section.pages.some((item) => item.id === initialPage))
    ? initialPage as SettingsPageId
    : "models";
  const [activePage, setActivePage] = useState<SettingsPageId>(initialSettingsPage);
  const [query, setQuery] = useState("");
  const page = findPage(activePage);
  const visibleSections = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("zh-CN");
    if (!normalized) return settingsSections;
    return settingsSections
      .map((section) => ({
        ...section,
        pages: section.pages.filter((item) => `${section.label} ${item.label} ${item.description}`.toLocaleLowerCase("zh-CN").includes(normalized)),
      }))
      .filter((section) => section.pages.length > 0);
  }, [query]);

  useEffect(() => {
    if (allSettingsPages.some((item) => item.id === initialPage)) {
      setActivePage(initialPage as SettingsPageId);
    }
  }, [initialPage]);

  return (
    <section className="settings-window">
      <header className={`app-titlebar secondary-titlebar${runtime.connection.desktopRuntime?.platform === "darwin" ? " is-macos" : ""}`}>
        <div className="app-title">HCode 设置</div>
        <WindowControls />
      </header>
      <div className="settings-center">
        <nav className="settings-nav" aria-label="设置分类">
          <div className="settings-brand">
            <HCodeBrandMark className="settings-brand-mark" decorative />
            <div>
              <strong>HCode 设置</strong>
              <span>模型与工作区</span>
            </div>
          </div>
          <button className="settings-back" type="button" onClick={onBackToWorkspace}>
            返回任务
          </button>
          <label className="settings-search">
            <Search size={15} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索设置" />
          </label>
          {visibleSections.map((section) => (
            <div key={section.id} className="settings-section">
              <h2>{section.label}</h2>
              {section.pages.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  aria-pressed={activePage === item.id}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
          {visibleSections.length === 0 ? <p className="settings-search-empty">没有匹配的设置</p> : null}
        </nav>
        <div className="settings-content" role="region" aria-label="设置内容">
          <SettingsPage onOpenWorkspace={onOpenWorkspace} page={page} runtime={runtime} />
        </div>
      </div>
    </section>
  );
}
