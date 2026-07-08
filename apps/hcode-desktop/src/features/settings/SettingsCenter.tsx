import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { settingsSections } from "./settingsCatalog";
import { SettingsPage } from "./SettingsPage";
import type { SettingsPageDefinition, SettingsPageId } from "./settingsTypes";

function findPage(pageId: SettingsPageId): SettingsPageDefinition {
  return settingsSections
    .flatMap((section) => section.pages)
    .find((page) => page.id === pageId)!;
}

export function SettingsCenter({
  onBackToWorkspace,
  runtime,
}: {
  onBackToWorkspace: () => void;
  runtime: AppServerRuntimeController;
}) {
  const [activePage, setActivePage] = useState<SettingsPageId>("general");
  const page = findPage(activePage);

  return (
    <section className="settings-center">
      <nav className="settings-nav" aria-label="设置分类">
        <button className="settings-back" type="button" onClick={onBackToWorkspace}>
          返回任务
        </button>
        {settingsSections.map((section) => (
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
      </nav>
      <div className="settings-content" role="region" aria-label="设置内容">
        <SettingsPage page={page} runtime={runtime} />
      </div>
    </section>
  );
}
