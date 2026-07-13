import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { readinessLabel, selectBotPlatformStats } from "../bots/botIntegrationModels";
import { ContextStatsPanel } from "../hcode/ContextStatsPanel";
import {
  appServerModeLabel,
  appServerProcessLabel,
  desktopPackageLabel,
  protocolRegistrationLabel,
  rendererModeLabel,
  runtimeBinaryLabel,
  runtimeCommandSourceLabel,
  runtimeInstallHint,
  runtimeManifestLabel,
} from "../hcode/desktopRuntimeLabels";
import { HarmonyInspector } from "../hcode/HarmonyInspector";
import { selectThreadActivityStats } from "../threads/threadActivityStats";

function selectWorkspacePath(runtime: AppServerRuntimeController) {
  return runtime.selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
}

function authStatusLabel(runtime: AppServerRuntimeController) {
  if (!runtime.authStatus) return "未返回";

  return `${runtime.authStatus.authMethod ?? "none"} · Provider Key 接入`;
}

export function Inspector({ runtime }: { runtime: AppServerRuntimeController }) {
  const [tab, setTab] = useState<"hcode" | "stats">("stats");
  const [refreshState, setRefreshState] = useState<string | null>(null);
  const approvals = runtime.pendingApprovals.filter(
    (approval) => approval.threadId === runtime.selectedThread?.threadId,
  );
  const activityStats = selectThreadActivityStats(runtime.selectedThread, runtime.pendingApprovals);
  const mcpServers = runtime.mcpServers?.data ?? [];
  const skillCount = runtime.skills?.data.reduce((total, entry) => total + entry.skills.length, 0) ?? 0;
  const pluginCount = runtime.plugins?.marketplaces.reduce(
    (total, marketplace) => total + marketplace.plugins.length,
    0,
  ) ?? 0;
  const errorEntries = Object.entries(runtime.errors);
  const workspacePath = selectWorkspacePath(runtime);
  const desktopRuntime = runtime.connection.desktopRuntime;
  const runtimeNeedsInstall = Boolean(
    desktopRuntime
      && desktopRuntime.appServerManaged
      && desktopRuntime.runtimeManifest
      && !desktopRuntime.runtimeExists,
  );
  const diffLineCount = runtime.gitDiffToRemote?.diff.split("\n").length ?? 0;
  const providerDefaults = runtime.providerDefaults?.data ?? [];
  const importStatus = runtime.externalAgentConfigImportStatus;
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);
  const runtimeInstall = runtimeInstallHint(desktopRuntime);

  async function refreshInspector() {
    setRefreshState("正在刷新 runtime...");
    try {
      await Promise.all([
        runtime.refreshCapabilityState(),
        runtime.refreshAccountState(),
        runtime.readAuthStatus({ includeToken: false, refreshToken: false }),
        workspacePath
          ? runtime.readGitDiffToRemote({ cwd: workspacePath })
          : Promise.resolve(),
      ]);
      setRefreshState("runtime 已刷新");
    } catch (error) {
      setRefreshState(error instanceof Error ? error.message : "runtime 刷新失败");
    }
  }

  return (
    <aside className="inspector" role="complementary" aria-label="HCode Inspector">
      <header className="inspector-title">
        <div>
          <h2>上下文与成本</h2>
          <span>{runtime.connection.status === "connected" ? "真实 app-server" : runtime.connection.status}</span>
        </div>
      </header>
      <div className="inspector-tabs">
        <button
          type="button"
          onClick={() => setTab("stats")}
          aria-pressed={tab === "stats"}
        >
          上下文
        </button>
        <button
          type="button"
          onClick={() => setTab("hcode")}
          aria-pressed={tab === "hcode"}
        >
          HCode
        </button>
      </div>
      {approvals.length > 0 ? (
        <section className="hcode-panel approval-inspector">
          <h3>待审批</h3>
          {approvals.map((approval) => (
            <article key={approval.id}>
              <strong>{approval.title}</strong>
              <p>{approval.description}</p>
              <div className="approval-actions">
                <button type="button" onClick={() => runtime.answerApproval(approval.id, "accept")}>允许</button>
                <button type="button" onClick={() => runtime.answerApproval(approval.id, "decline")}>拒绝</button>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      {tab === "stats" ? (
        <>
          <ContextStatsPanel runtime={runtime} />
          <section className="hcode-panel inspector-list-panel">
            <div className="panel-title-row">
              <h2>当前会话</h2>
              <span>{runtime.selectedThread?.status ?? "idle"}</span>
            </div>
            <dl className="inspector-kv">
              <div>
                <dt>Thread</dt>
                <dd>{runtime.selectedThread?.threadId ?? "未选择"}</dd>
              </div>
              <div>
                <dt>Workspace</dt>
                <dd>{runtime.selectedThread?.cwd ?? workspacePath}</dd>
              </div>
              <div>
                <dt>Goal</dt>
                <dd>{runtime.selectedThreadGoal?.status ?? "--"}</dd>
              </div>
              <div>
                <dt>Approvals</dt>
                <dd>{activityStats.approvalCount}</dd>
              </div>
              <div>
                <dt>Tool runs</dt>
                <dd>{activityStats.toolActivityCount}</dd>
              </div>
              <div>
                <dt>Trace</dt>
                <dd>{activityStats.traceCount}</dd>
              </div>
            </dl>
          </section>
          <section className="hcode-panel inspector-list-panel">
            <div className="panel-title-row">
              <h2>Runtime 概览</h2>
              <span>{refreshState ?? "真实数据"}</span>
            </div>
            {runtimeNeedsInstall ? (
              <div className="integration-note">
                <p>内置 runtime 清单已找到，但当前平台二进制还未进入桌面资源目录。</p>
                {runtimeInstall ? (
                  <p>
                    目标目录 {runtimeInstall.platformDir} 缺少 CLI；应生成到 {runtimeInstall.expectedRuntimePath}，
                    对应打包命令 {runtimeInstall.command}。
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="inspector-action-row">
              <button type="button" onClick={() => void refreshInspector()}>刷新</button>
              <button type="button" onClick={() => void runtime.readAuthStatus({ includeToken: false, refreshToken: false })}>Auth</button>
              <button
                type="button"
                disabled={!workspacePath}
                onClick={() => workspacePath && void runtime.readGitDiffToRemote({ cwd: workspacePath })}
              >
                Git
              </button>
            </div>
            <dl className="inspector-kv">
              <div>
                <dt>Desktop</dt>
                <dd>{appServerModeLabel(desktopRuntime)} · {desktopRuntime ? runtimeCommandSourceLabel(desktopRuntime.runtimeCommandSource) : "桌面壳未返回"}</dd>
              </div>
              <div>
                <dt>Runtime binary</dt>
                <dd>{runtimeBinaryLabel(desktopRuntime)}</dd>
              </div>
              <div>
                <dt>Renderer</dt>
                <dd>{rendererModeLabel(desktopRuntime)} · {desktopRuntime ? desktopPackageLabel(desktopRuntime) : "桌面壳未返回"}</dd>
              </div>
              <div>
                <dt>Expected runtime</dt>
                <dd>{desktopRuntime?.expectedRuntimePath ?? "未检测到"}</dd>
              </div>
              <div>
                <dt>Manifest</dt>
                <dd>{runtimeManifestLabel(desktopRuntime)}</dd>
              </div>
              <div>
                <dt>Manifest path</dt>
                <dd>{desktopRuntime?.runtimeManifestPath ?? "未检测到"}</dd>
              </div>
              <div>
                <dt>App-server</dt>
                <dd>{desktopRuntime?.appServerWsUrl ?? runtime.connection.url}</dd>
              </div>
              <div>
                <dt>CLI</dt>
                <dd>{desktopRuntime?.runtimeCommand ?? "未检测到"}</dd>
              </div>
              <div>
                <dt>PID</dt>
                <dd>{appServerProcessLabel(desktopRuntime)}</dd>
              </div>
              <div>
                <dt>Platform</dt>
                <dd>{desktopRuntime?.platform ?? runtime.connection.platformOs ?? "未返回"}</dd>
              </div>
              <div>
                <dt>Auth</dt>
                <dd>{authStatusLabel(runtime)}</dd>
              </div>
              <div>
                <dt>Providers</dt>
                <dd>{runtime.providerConfig ? `${runtime.providerConfig.providerCount} 已配置` : "未返回"}</dd>
              </div>
              <div>
                <dt>Secrets</dt>
                <dd>{runtime.hcodeSettings?.secretCount ?? runtime.secrets?.secrets.length ?? "--"}</dd>
              </div>
              <div>
                <dt>Bot</dt>
                <dd>{runtime.botStatus ? `${botStats.readyPlatforms}/${botStats.totalPlatforms}` : "未返回"}</dd>
              </div>
              <div>
                <dt>Git diff</dt>
                <dd>{runtime.gitDiffToRemote ? `${diffLineCount} 行` : "未返回"}</dd>
              </div>
              <div>
                <dt>Import</dt>
                <dd>{importStatus ? `${importStatus.completed ? "已完成" : "进行中"} · ${importStatus.importId}` : "空闲"}</dd>
              </div>
              <div>
                <dt>Sandbox</dt>
                <dd>{runtime.windowsSandboxReadiness?.status ?? "未返回"}</dd>
              </div>
            </dl>
            <div className="settings-data-list">
              {providerDefaults.slice(0, 4).map((provider) => (
                <article className="settings-data-row" key={provider.id}>
                  <div>
                    <strong>{provider.name}</strong>
                    <p>{provider.baseUrl ?? provider.kind}</p>
                  </div>
                  <span>{provider.defaultModel ?? provider.id}</span>
                </article>
              ))}
            </div>
          </section>
          <section className="hcode-panel inspector-list-panel">
            <h3>活动工具</h3>
            <dl>
              <div>
                <dt>MCP servers</dt>
                <dd>{mcpServers.length}</dd>
              </div>
              <div>
                <dt>Skills</dt>
                <dd>{skillCount}</dd>
              </div>
              <div>
                <dt>Plugins</dt>
                <dd>{pluginCount}</dd>
              </div>
            </dl>
            <div className="settings-data-list">
              {mcpServers.slice(0, 4).map((server) => (
                <article className="settings-data-row" key={server.name}>
                  <div>
                    <strong>{server.serverInfo?.title ?? server.name}</strong>
                    <p>{Object.keys(server.tools).length} tools · {server.resources.length} resources</p>
                  </div>
                  <span>{server.authStatus}</span>
                </article>
              ))}
            </div>
          </section>
          <section className="hcode-panel inspector-list-panel">
            <h3>桌面深链</h3>
            {desktopRuntime?.pendingDeepLinks.length ? null : <p className="integration-note">当前没有收到桌面协议唤起。</p>}
            <div className="settings-data-list">
              {(desktopRuntime?.pendingDeepLinks ?? []).slice().reverse().map((link) => (
                <article className="settings-data-row" key={link}>
                  <div>
                    <strong>{link}</strong>
                    <p>{protocolRegistrationLabel(desktopRuntime)}</p>
                  </div>
                  <span>deep link</span>
                </article>
              ))}
            </div>
          </section>
          <section className="hcode-panel inspector-list-panel">
            <h3>桌面文件入口</h3>
            {desktopRuntime?.pendingWorkspaceFiles.length ? null : <p className="integration-note">当前没有收到 .hcode 文件打开事件。</p>}
            <div className="settings-data-list">
              {(desktopRuntime?.pendingWorkspaceFiles ?? []).slice().reverse().map((filePath) => (
                <article className="settings-data-row" key={filePath}>
                  <div>
                    <strong>{filePath}</strong>
                    <p>.hcode 文件关联</p>
                  </div>
                  <span>file</span>
                </article>
              ))}
            </div>
          </section>
          <section className="hcode-panel inspector-list-panel">
            <h3>Runtime issues</h3>
            {errorEntries.length === 0 ? <p className="integration-note">当前没有 app-server 能力读取错误。</p> : null}
            <div className="settings-data-list">
              {errorEntries.map(([scope, message]) => (
                <article className="settings-data-row" key={scope}>
                  <div>
                    <strong>{scope}</strong>
                    <p>{message}</p>
                  </div>
                  <span>error</span>
                </article>
              ))}
            </div>
          </section>
          <section className="hcode-panel inspector-list-panel">
            <h3>机器人接入</h3>
            <dl>
              <div>
                <dt>Ready</dt>
                <dd>{botStats.readyPlatforms}/{botStats.totalPlatforms}</dd>
              </div>
              <div>
                <dt>Credentials</dt>
                <dd>{botStats.configuredCredentials}/{botStats.totalPlatforms}</dd>
              </div>
              <div>
                <dt>Control</dt>
                <dd>{runtime.botStatus?.controlServiceUrl ?? "未配置"}</dd>
              </div>
            </dl>
            <div className="settings-data-list">
              {botStats.rows.map(({ connection, profile }) => (
                <article className="settings-data-row" key={profile.platform}>
                  <div>
                    <strong>{connection?.label ?? profile.label}</strong>
                    <p>{connection?.endpoint ?? profile.endpoint}</p>
                  </div>
                  <span>{readinessLabel(connection?.readiness ?? "notReturned")}</span>
                </article>
              ))}
            </div>
          </section>
        </>
      ) : <HarmonyInspector runtime={runtime} />}
    </aside>
  );
}
