import { ChevronLeft, Search, Server, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useI18n, useT } from "../i18n/i18n";
import { HCodeBrandMark } from "../layout/HCodeBrandMark";
import { WindowControls } from "../layout/WindowControls";
import { settingsSections } from "./settingsCatalog";
import { settingsPageDescription, settingsPageLabel, settingsSectionLabel } from "./settingsCatalogI18n";
import { SettingsDiagnosticsDrawer } from "./SettingsDiagnosticsDrawer";
import { settingsFieldTargetSelector } from "./settingsFieldTargets";
import { SettingsPage } from "./SettingsPage";
import {
  searchSettingsFields,
  settingsFieldDefinitions,
  type SettingsFieldDefinition,
} from "./settingsSchema";
import type { SettingsPageDefinition, SettingsPageId } from "./settingsTypes";
import { SettingsPageIcon, settingsToneForPage } from "./settingsVisuals";
import {
  SettingsSaveBar,
  SettingsWorkbenchProvider,
  SettingsWorkbenchToolbar,
  useSettingsWorkbench,
} from "./SettingsWorkbench";
import "./settingsFieldTargets.css";

function findPage(pageId: SettingsPageId): SettingsPageDefinition {
  const page = settingsSections.flatMap((section) => section.pages).find((item) => item.id === pageId);
  if (!page) throw new Error(`Unknown settings page: ${pageId}`);
  return page;
}

const allSettingsPages = settingsSections.flatMap((section) => section.pages);

type SettingsCenterProps = {
  initialPage?: string | null;
  onBackToWorkspace: () => void;
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  runtime: AppServerRuntimeController;
};

export function SettingsCenter({ initialPage, ...props }: SettingsCenterProps) {
  const initialSettingsPage = settingsSections.some((section) => section.pages.some((item) => item.id === initialPage))
    ? initialPage as SettingsPageId
    : "models";
  const [activePage, setActivePage] = useState<SettingsPageId>(initialSettingsPage);

  useEffect(() => {
    if (allSettingsPages.some((item) => item.id === initialPage)) setActivePage(initialPage as SettingsPageId);
  }, [initialPage]);

  return (
    <SettingsWorkbenchProvider activePage={activePage}>
      <SettingsCenterContent {...props} activePage={activePage} setActivePage={setActivePage} />
    </SettingsWorkbenchProvider>
  );
}

function SettingsCenterContent({
  activePage,
  onBackToWorkspace,
  onOpenWorkspace,
  runtime,
  setActivePage,
}: Omit<SettingsCenterProps, "initialPage"> & {
  activePage: SettingsPageId;
  setActivePage: (page: SettingsPageId) => void;
}) {
  const t = useT();
  const { locale } = useI18n();
  const { advancedMode, requestNavigation } = useSettingsWorkbench();
  const [query, setQuery] = useState("");
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const page = findPage(activePage);
  const selectedField = selectedFieldId
    ? settingsFieldDefinitions.find((definition) => definition.id === selectedFieldId) ?? null
    : null;

  const fieldMatches = useMemo(
    () => searchSettingsFields(query, advancedMode),
    [advancedMode, query],
  );

  const visibleSections = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase(locale);
    if (!normalized) return settingsSections;
    const matchingPages = new Set(fieldMatches.map((definition) => definition.pageId));
    return settingsSections
      .map((section) => ({
        ...section,
        pages: section.pages.filter((item) => matchingPages.has(item.id) || [
          settingsSectionLabel(section, t),
          settingsPageLabel(item, t),
          settingsPageDescription(item, t),
        ].join(" ").toLocaleLowerCase(locale).includes(normalized)),
      }))
      .filter((section) => section.pages.length > 0);
  }, [fieldMatches, locale, query, t]);

  useEffect(() => {
    if (!advancedMode) setDiagnosticsOpen(false);
  }, [advancedMode]);

  useEffect(() => {
    if (!selectedField || selectedField.pageId !== activePage) return;
    let highlightedTarget: HTMLElement | null = null;
    let highlightTimer: number | null = null;
    const timer = window.setTimeout(() => {
      const mappedSelector = settingsFieldTargetSelector(selectedField.id);
      const mappedTarget = mappedSelector ? document.querySelector<HTMLElement>(mappedSelector) : null;
      const escaped = selectedField.id.replace(/"/g, "\\\"");
      const directTarget = document.querySelector<HTMLElement>(`[data-setting-id="${escaped}"]`);
      const target = mappedTarget ?? directTarget;
      if (target) {
        if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        highlightedTarget = target;
        target.classList.add("settings-field-target-active");
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.focus({ preventScroll: true });
        highlightTimer = window.setTimeout(() => {
          target.classList.remove("settings-field-target-active");
          highlightedTarget = null;
        }, 1900);
      } else {
        document.querySelector<HTMLElement>(".settings-page-body")?.scrollIntoView({ block: "start" });
      }
    }, 60);
    return () => {
      window.clearTimeout(timer);
      if (highlightTimer !== null) window.clearTimeout(highlightTimer);
      highlightedTarget?.classList.remove("settings-field-target-active");
    };
  }, [activePage, selectedField]);

  const runtimeState = runtime.connection.status;
  const runtimeLabel = runtimeState === "error"
    ? "Runtime 异常"
    : runtimeState === "connecting"
      ? "正在连接"
      : runtime.connection.userAgent || "Runtime 已连接";

  async function openPage(pageId: SettingsPageId) {
    if (pageId === activePage || !(await requestNavigation())) return;
    setSelectedFieldId(null);
    setDiagnosticsOpen(false);
    setActivePage(pageId);
  }

  async function openField(definition: SettingsFieldDefinition) {
    if (definition.pageId !== activePage && !(await requestNavigation())) return;
    setActivePage(definition.pageId);
    setSelectedFieldId(definition.id);
    setQuery("");
  }

  async function backToWorkspace() {
    if (await requestNavigation()) onBackToWorkspace();
  }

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

          <button className="settings-back" type="button" onClick={() => void backToWorkspace()}>
            <ChevronLeft size={16} />
            <span>返回工作区</span>
          </button>

          <div className="settings-search-wrap">
            <label className="settings-search">
              <Search size={15} />
              <input
                aria-label="搜索设置"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索字段、配置键或能力"
              />
              {query ? <button aria-label="清除搜索" onClick={() => setQuery("")} type="button"><X size={13} /></button> : null}
            </label>
            {query.trim() ? (
              <div className="settings-field-search-results" role="listbox" aria-label="设置字段搜索结果">
                {fieldMatches.slice(0, 8).map((definition) => (
                  <button key={definition.id} type="button" role="option" onClick={() => void openField(definition)}>
                    <span>
                      <strong>{definition.label}</strong>
                      <small>{settingsPageLabel(findPage(definition.pageId), t)}</small>
                    </span>
                    <p>{definition.description}</p>
                    {definition.advanced ? <em>高级</em> : null}
                  </button>
                ))}
                {fieldMatches.length > 8 ? <div className="settings-field-search-more">还有 {fieldMatches.length - 8} 个匹配字段，请继续输入缩小范围。</div> : null}
                {!fieldMatches.length ? <div className="settings-field-search-more">没有匹配的具体字段，下面仍会显示匹配的设置页面。</div> : null}
              </div>
            ) : null}
          </div>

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
                      onClick={() => void openPage(item.id)}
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
                <span>尝试搜索“模型”“快捷键”“approval_policy”或“MCP”。</span>
              </div>
            ) : null}
          </div>

          <div className={`settings-runtime-card is-${runtimeState}`}>
            <span className="settings-runtime-card-icon"><Server size={15} /></span>
            <div><strong>{runtimeLabel}</strong><small>{runtime.connection.desktopRuntime?.appVersion ?? "Desktop Runtime"}</small></div>
          </div>
        </nav>
        <div className="settings-content" role="region" aria-label={t("settings.title")}>
          <SettingsWorkbenchToolbar onOpenDiagnostics={() => setDiagnosticsOpen(true)} />
          <SettingsPage
            onOpenWorkspace={onOpenWorkspace}
            page={page}
            runtime={runtime}
            selectedField={selectedField?.pageId === activePage ? selectedField : null}
          />
          <SettingsSaveBar />
        </div>
      </div>
      <SettingsDiagnosticsDrawer
        field={selectedField?.pageId === activePage ? selectedField : null}
        open={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
        runtime={runtime}
      />
    </section>
  );
}
