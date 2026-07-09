import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { settingsSections } from "./settingsCatalog";
import { SettingsPage } from "./SettingsPage";
import type { SettingsPageDefinition, SettingsPageId } from "./settingsTypes";
import {
  selectCacheHitPercent,
  selectContextLeftPercent,
} from "../threads/threadSelectors";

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
  const [activePage, setActivePage] = useState<SettingsPageId>("models");
  const page = findPage(activePage);
  const thread = runtime.selectedThread;

  return (
    <section className="settings-window">
      <header className="app-titlebar">
        <div className="window-controls" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="app-title">HCode Desktop - Settings</div>
        <div className="titlebar-status">
          <span>{runtime.connection.status === "connected" ? "real app-server config" : runtime.connection.status}</span>
        </div>
      </header>
      <div className="settings-center">
        <nav className="settings-nav" aria-label="设置分类">
          <div className="settings-brand">
            <div className="side-rail-mark">HC</div>
            <div>
              <strong>HCode 设置</strong>
              <span>Codex-style structure</span>
            </div>
          </div>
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
        <aside className="settings-inspector" aria-label="设置摘要">
          <section className="hcode-panel">
            <h3>机器人 / 外部平台</h3>
            <p>Reasonix 里的机器人接入纳入 HCode，但配置入口保持 Codex 风格设置项。</p>
            <dl>
              <div><dt>飞书 Bot</dt><dd>{runtime.botConfig?.exists ? "可配置" : "未启用"}</dd></div>
              <div><dt>企业微信</dt><dd>{runtime.botConfig?.exists ? "可配置" : "未启用"}</dd></div>
              <div><dt>QQ 机器人</dt><dd>{runtime.botConfig?.exists ? "可配置" : "未启用"}</dd></div>
            </dl>
          </section>
          <section className="hcode-panel">
            <h3>当前会话统计</h3>
            <dl>
              <div><dt>上下文</dt><dd>{thread ? `${selectContextLeftPercent(thread)}%` : "服务端"}</dd></div>
              <div><dt>缓存命中</dt><dd>{thread ? `${selectCacheHitPercent(thread)}%` : "实时"}</dd></div>
              <div><dt>费用</dt><dd>{thread ? `$${thread.usage.totalCostUsd.toFixed(3)}` : "Provider"}</dd></div>
              <div><dt>工具调用</dt><dd>{runtime.pendingApprovals.length} 审批</dd></div>
            </dl>
          </section>
          <section className="hcode-panel">
            <h3>安全边界</h3>
            <p>
              Key 只写入 HCode 配置或系统安全存储；敏感值在 UI 中默认脱敏，所有工具权限、MCP 服务、
              机器人 Webhook 都需要用户显式启用。
            </p>
          </section>
        </aside>
      </div>
    </section>
  );
}
