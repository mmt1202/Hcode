import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { settingsSections } from "./settingsCatalog";
import { SettingsPage } from "./SettingsPage";
import type { SettingsPageDefinition, SettingsPageId } from "./settingsTypes";
import { WindowControls } from "../layout/WindowControls";
import { HCodeBrandMark } from "../layout/HCodeBrandMark";
import { selectBotPlatformStats } from "../bots/botIntegrationModels";
import {
  appServerModeLabel,
  desktopPackageLabel,
  protocolRegistrationLabel,
  rendererModeLabel,
  runtimeInstallHint,
  runtimeCommandSourceLabel,
} from "../hcode/desktopRuntimeLabels";
import {
  selectCacheHitPercent,
  selectContextLeftPercent,
} from "../threads/threadSelectors";
import { selectThreadActivityStats } from "../threads/threadActivityStats";

function findPage(pageId: SettingsPageId): SettingsPageDefinition {
  return settingsSections
    .flatMap((section) => section.pages)
    .find((page) => page.id === pageId)!;
}

const allSettingsPages = settingsSections.flatMap((section) => section.pages);

function desktopRuntimeReadiness(desktopRuntime: AppServerRuntimeController["connection"]["desktopRuntime"]) {
  if (!desktopRuntime) return "未检测到";
  if (!desktopRuntime.appServerManaged) return "外部 app-server";
  return desktopRuntime.runtimeExists ? "运行时已就绪" : "运行时缺失";
}

function desktopManifestLabel(desktopRuntime: AppServerRuntimeController["connection"]["desktopRuntime"]) {
  const manifest = desktopRuntime?.runtimeManifest;
  if (!manifest) return "manifest 未读取";
  return `${manifest.profile} · ${manifest.platform}/${manifest.arch}`;
}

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
  const page = findPage(activePage);
  const thread = runtime.selectedThread;
  const desktopRuntime = runtime.connection.desktopRuntime;
  const runtimeInstall = runtimeInstallHint(desktopRuntime);
  const activityStats = selectThreadActivityStats(thread, runtime.pendingApprovals);
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);

  useEffect(() => {
    if (allSettingsPages.some((item) => item.id === initialPage)) {
      setActivePage(initialPage as SettingsPageId);
    }
  }, [initialPage]);

  return (
    <section className="settings-window">
      <header className="app-titlebar">
        <WindowControls />
        <div className="app-title">HCode 设置</div>
        <div className="titlebar-status">
          <span>{runtime.connection.status === "connected" ? "真实 app-server 配置" : runtime.connection.status}</span>
        </div>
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
          <SettingsPage onOpenWorkspace={onOpenWorkspace} page={page} runtime={runtime} />
        </div>
        <aside className="settings-inspector" aria-label="设置摘要">
          <section className="hcode-panel">
            <h3>桌面 Runtime</h3>
            {runtimeInstall ? (
              <p className="integration-note">
                当前桌面壳已读到 manifest，但 {runtimeInstall.platformDir} 的 runtime 还未就绪。
                预期路径：{runtimeInstall.expectedRuntimePath}。安装/打包命令：{runtimeInstall.command}
              </p>
            ) : null}
            <dl>
              <div><dt>模式</dt><dd>{desktopRuntime ? `${rendererModeLabel(desktopRuntime)} · ${desktopPackageLabel(desktopRuntime)}` : "未检测到"}</dd></div>
              <div><dt>运行时</dt><dd>{desktopRuntimeReadiness(desktopRuntime)}</dd></div>
              <div><dt>App ID</dt><dd>{desktopRuntime?.appId ?? "未检测到"}</dd></div>
              <div><dt>协议</dt><dd>{protocolRegistrationLabel(desktopRuntime)}</dd></div>
              <div><dt>CLI 来源</dt><dd>{desktopRuntime ? runtimeCommandSourceLabel(desktopRuntime.runtimeCommandSource) : "未检测到"}</dd></div>
              <div><dt>App-server</dt><dd>{appServerModeLabel(desktopRuntime)}</dd></div>
              <div><dt>CLI 命令</dt><dd>{desktopRuntime?.runtimeCommand ?? "未检测到"}</dd></div>
              <div><dt>预期路径</dt><dd>{desktopRuntime?.expectedRuntimePath ?? "未检测到"}</dd></div>
              <div><dt>应用路径</dt><dd>{desktopRuntime?.exePath ?? "未检测到"}</dd></div>
              <div><dt>日志路径</dt><dd>{desktopRuntime?.logsPath ?? "未检测到"}</dd></div>
              <div><dt>主进程</dt><dd>{desktopRuntime?.processId ?? "未检测到"}</dd></div>
              <div><dt>Manifest</dt><dd>{desktopManifestLabel(desktopRuntime)}</dd></div>
              <div><dt>Manifest 路径</dt><dd>{desktopRuntime?.runtimeManifestPath ?? "未检测到"}</dd></div>
              <div><dt>Binaries</dt><dd>{desktopRuntime?.runtimeManifest?.binaries.join(", ") || "未返回"}</dd></div>
              <div><dt>WS</dt><dd>{desktopRuntime?.appServerWsUrl ?? runtime.connection.url}</dd></div>
              <div><dt>深链</dt><dd>{desktopRuntime?.pendingDeepLinks.length ?? 0}</dd></div>
              <div><dt>文件关联</dt><dd>{desktopRuntime?.pendingWorkspaceFiles.length ?? 0}</dd></div>
            </dl>
          </section>
          <section className="hcode-panel">
            <h3>机器人 / 外部平台</h3>
            <p>QQ、微信、飞书连接使用 HCode Bot 配置和本机加密 token。</p>
            <dl>
              <div><dt>Ready</dt><dd>{botStats.readyPlatforms}/{botStats.totalPlatforms}</dd></div>
              <div><dt>Credentials</dt><dd>{botStats.configuredCredentials}/{botStats.totalPlatforms}</dd></div>
              <div><dt>Control</dt><dd>{runtime.botStatus?.controlServiceUrl ?? "未配置"}</dd></div>
            </dl>
          </section>
          <section className="hcode-panel">
            <h3>当前会话统计</h3>
            <dl>
              <div><dt>上下文</dt><dd>{thread ? `${selectContextLeftPercent(thread)}%` : "--"}</dd></div>
              <div><dt>缓存命中</dt><dd>{thread ? `${selectCacheHitPercent(thread)}%` : "--"}</dd></div>
              <div><dt>费用</dt><dd>{thread && thread.usage.totalCostUsd > 0 ? `$${thread.usage.totalCostUsd.toFixed(3)}` : "--"}</dd></div>
              <div><dt>工具运行</dt><dd>{activityStats.toolActivityCount}</dd></div>
              <div><dt>审批</dt><dd>{activityStats.approvalCount}</dd></div>
              <div><dt>Trace</dt><dd>{activityStats.traceCount}</dd></div>
            </dl>
          </section>
          <section className="hcode-panel">
            <h3>安全边界</h3>
            <p>
              Key 只写入本机加密 secrets 或系统环境引用；敏感值在 UI 中默认脱敏，所有工具权限、MCP 服务、
              机器人 Webhook 都需要用户显式启用。
            </p>
          </section>
        </aside>
      </div>
    </section>
  );
}
