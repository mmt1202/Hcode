import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { StatusBarItemId } from "../appearance/statusBarItems";
import { runtimeInstallHint } from "../hcode/desktopRuntimeLabels";
import { cloneDesktopSettingsDefaults, readDesktopSettings, type DesktopUserSettings } from "../settings/desktopSettings";
import { selectContextLeftPercent } from "../threads/threadSelectors";

export function StatusBar({ runtime }: { runtime: AppServerRuntimeController }) {
  const [settings, setSettings] = useState<DesktopUserSettings>(cloneDesktopSettingsDefaults);
  const thread = runtime.selectedThread;
  const desktopRuntime = runtime.connection.desktopRuntime;
  const runtimeInstall = runtimeInstallHint(desktopRuntime);
  const availableTools = runtime.hcodeSettings?.toolchainReports.filter((report) => report.status === "available").length ?? 0;
  const totalTools = runtime.hcodeSettings?.toolchainReports.length ?? 0;
  const providerLabel = runtime.config?.config.model ?? runtime.config?.config.model_provider ?? thread?.modelProvider ?? "未配置 Provider";

  useEffect(() => {
    let cancelled = false;
    void readDesktopSettings().then((next) => { if (!cancelled) setSettings(next); });
    const unsubscribe = window.hcodeDesktop?.onDesktopSettingsChanged?.(setSettings) ?? (() => undefined);
    return () => { cancelled = true; unsubscribe(); };
  }, []);

  const items = useMemo<Record<StatusBarItemId, ReactNode>>(() => ({
    runtime: <span className={`connection-state connection-${runtime.connection.status}`} title={runtime.connection.errorMessage ?? runtime.connection.url}>{runtime.connection.status === "connected" ? "已连接" : runtime.connection.status === "connecting" ? "连接中" : "连接失败"}</span>,
    provider: <span className="status-provider" title={providerLabel}>{providerLabel}</span>,
    workspace: <span title={runtime.connection.workspaceRoot ?? "未选择工作区"}>{runtime.connection.workspaceRoot?.split(/[\\/]/).filter(Boolean).at(-1) ?? "无工作区"}</span>,
    usage: thread ? <span className="status-context">上下文剩余 {selectContextLeftPercent(thread)}%</span> : <span>无活动任务</span>,
    git: <span>{runtime.gitDiffToRemote ? "Git 已连接" : "Git 未读取"}</span>,
    approvals: <span className={runtime.pendingApprovals.length ? "status-attention" : ""}>{runtime.pendingApprovals.length} 个待审批</span>,
  }), [providerLabel, runtime.connection.errorMessage, runtime.connection.status, runtime.connection.url, runtime.connection.workspaceRoot, runtime.gitDiffToRemote, runtime.pendingApprovals.length, thread]);

  if (!settings.appearance.showStatusBar) return null;

  return <div className="status-bar">
    {settings.appearance.statusBarItems.map((item) => <span className="status-bar-item" data-status-item={item} key={item}>{items[item]}</span>)}
    {runtime.lastActionError ? <span className="status-error">{runtime.lastActionError}</span> : null}
    {runtimeInstall ? <span className="status-error" title={runtimeInstall.command}>Runtime 未完整安装</span> : null}
    {thread ? <span>{thread.status === "active" ? "正在工作" : "空闲"}</span> : null}
    {totalTools > 0 && availableTools < totalTools ? <span className="status-attention">Harmony 工具 {availableTools}/{totalTools}</span> : null}
  </div>;
}
