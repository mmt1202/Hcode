import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsDataList } from "./SettingsDataList";
import {
  configOrigin,
  configValue,
  desktopRuntimeMode,
  formatDateSeconds,
  formatNumber,
  sourceLabel,
} from "./productSettingsShared";

export function CorePreferencesSettingsPanel({
  mode,
  runtime,
}: {
  mode: "appearance" | "general" | "keyboard" | "profile";
  runtime: AppServerRuntimeController;
}) {
  const config = runtime.config?.config;
  const desktopConfig = config?.desktop ?? null;
  const rows: Array<[string, string]> = mode === "general"
    ? [
        ["model", configValue(config, "model")],
        ["model_provider", configValue(config, "model_provider")],
        ["approval_policy", configValue(config, "approval_policy")],
        ["sandbox_mode", configValue(config, "sandbox_mode")],
        ["web_search", configValue(config, "web_search")],
        ["service_tier", configValue(config, "service_tier")],
      ]
    : mode === "appearance"
      ? [
          ["desktop.theme", desktopConfig?.theme ? String(desktopConfig.theme) : "未返回"],
          ["desktop.density", desktopConfig?.density ? String(desktopConfig.density) : "未返回"],
          ["desktop.font", desktopConfig?.font ? String(desktopConfig.font) : "未返回"],
          ["desktop.status_bar", desktopConfig?.status_bar ? JSON.stringify(desktopConfig.status_bar).slice(0, 200) : "未返回"],
          ["desktop.inspector", desktopConfig?.inspector ? JSON.stringify(desktopConfig.inspector).slice(0, 200) : "未返回"],
        ]
      : mode === "keyboard"
        ? [
            ["desktop.keybindings", desktopConfig?.keybindings ? JSON.stringify(desktopConfig.keybindings).slice(0, 320) : "未返回"],
            ["desktop.command_palette", desktopConfig?.command_palette ? JSON.stringify(desktopConfig.command_palette).slice(0, 240) : "未返回"],
            ["desktop.composer", desktopConfig?.composer ? JSON.stringify(desktopConfig.composer).slice(0, 240) : "未返回"],
            ["desktop.approvals", desktopConfig?.approvals ? JSON.stringify(desktopConfig.approvals).slice(0, 240) : "未返回"],
          ]
        : [
            ["HCode 配置目录", runtime.connection.codexHome ?? "未返回"],
            ["config layers", runtime.config?.layers?.map((layer) => `${sourceLabel(layer.name)}:${layer.version}`).join(", ") ?? "未返回"],
            ["provider config", runtime.providerConfig?.exists ? `${runtime.providerConfig.providerCount} providers` : "未配置"],
            ["secrets", String(runtime.hcodeSettings?.secretCount ?? runtime.secrets?.secrets.length ?? "未返回")],
            ["docs commit", runtime.docsSummary?.sourceCommit ?? "未返回"],
          ];
  const title = mode === "general"
    ? "General runtime preferences"
    : mode === "appearance"
      ? "Appearance preferences"
      : mode === "keyboard"
        ? "Keyboard and command surface"
        : "Profile and config sources";

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>{title}</h2>
            <p>读取真实 <code>config/read</code>、桌面 runtime 和 HCode 聚合状态；未返回的偏好不以默认值伪装。</p>
          </div>
          <button type="button" onClick={() => void runtime.refreshCapabilityState()}>
            刷新
          </button>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>Config layers</span>
            <strong>{runtime.config?.layers?.length ?? 0}</strong>
          </div>
          <div>
            <span>Provider</span>
            <strong>{runtime.config?.config.model_provider ?? runtime.selectedThread?.modelProvider ?? "未配置"}</strong>
          </div>
          <div>
            <span>Approval</span>
            <strong>{configValue(runtime.config?.config, "approval_policy")}</strong>
          </div>
          <div>
            <span>Desktop</span>
            <strong>{desktopRuntimeMode(runtime)}</strong>
          </div>
        </div>
      </section>

      <SettingsDataList
        title="Effective settings"
        emptyLabel="config/read 没有返回设置。"
        items={rows.map(([key, value]) => ({
          id: key,
          label: key,
          meta: value,
          status: configOrigin(runtime, key.includes(".") ? key.split(".")[0] : key),
          badges: [mode],
        }))}
      />

      <SettingsDataList
        title="Config layers"
        emptyLabel="app-server 未返回配置层。"
        items={(runtime.config?.layers ?? []).map((layer) => ({
          id: `${sourceLabel(layer.name)}:${layer.version}`,
          label: sourceLabel(layer.name),
          meta: layer.disabledReason ?? JSON.stringify(layer.config).slice(0, 240),
          status: layer.version,
          badges: [layer.disabledReason ? "disabled" : "active"],
        }))}
      />
    </div>
  );
}

export function ArchiveSettingsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const threads = runtime.threadList?.data ?? [];
  const activeThreads = threads.filter((thread) => thread.status.type === "active");
  const [archivedThreads, setArchivedThreads] = useState<typeof threads>([]);
  const [archiveState, setArchiveState] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void runtime.listThreads({
      archived: true,
      cursor: null,
      limit: 50,
      sortDirection: "desc",
      sortKey: "recency_at",
    }).then((response) => {
      if (!cancelled) {
        setArchivedThreads(response.data);
      }
    }).catch((error) => {
      if (!cancelled) {
        setArchiveState(error instanceof Error ? error.message : "读取已归档线程失败");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [runtime.connection.workspaceRoot, runtime.selectedThreadId, runtime.listThreads]);

  async function refreshArchivedThreads() {
    setArchiveState("正在读取已归档线程...");
    try {
      const response = await runtime.listThreads({
        archived: true,
        cursor: null,
        limit: 50,
        sortDirection: "desc",
        sortKey: "recency_at",
      });
      setArchivedThreads(response.data);
      setArchiveState(`已返回 ${response.data.length} 个已归档线程`);
    } catch (error) {
      setArchiveState(error instanceof Error ? error.message : "读取已归档线程失败");
    }
  }

  async function openArchivedThread(threadId: string) {
    setArchiveState("正在打开归档线程...");
    try {
      await runtime.selectThread(threadId);
      setArchiveState("归档线程已打开，可继续恢复或查看详情");
    } catch (error) {
      setArchiveState(error instanceof Error ? error.message : "打开归档线程失败");
    }
  }

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Thread archive</h2>
            <p>基于真实 <code>thread/list</code> 和当前线程状态展示归档入口；不生成静态归档列表。</p>
          </div>
          <div className="settings-button-row">
            <button type="button" onClick={() => void runtime.archiveSelectedThread()} disabled={!runtime.selectedThreadId}>
              归档当前线程
            </button>
            <button type="button" onClick={() => void runtime.deleteSelectedThread()} disabled={!runtime.selectedThreadId}>
              删除当前线程
            </button>
            <button type="button" onClick={() => void refreshArchivedThreads()}>
              刷新归档列表
            </button>
          </div>
        </header>
        {archiveState ? <p className="integration-note">{archiveState}</p> : null}
        <div className="settings-metric-row">
          <div>
            <span>Threads</span>
            <strong>{threads.length}</strong>
          </div>
          <div>
            <span>Loaded</span>
            <strong>{runtime.threadRead ? "yes" : "no"}</strong>
          </div>
          <div>
            <span>Active</span>
            <strong>{activeThreads.length}</strong>
          </div>
          <div>
            <span>Selected</span>
            <strong>{runtime.selectedThreadId ?? "--"}</strong>
          </div>
        </div>
      </section>

      <SettingsDataList
        title="Archive capability"
        emptyLabel="当前没有选中线程，无法展示归档操作上下文。"
        items={runtime.selectedThread ? [
          {
            id: runtime.selectedThread.threadId,
            label: runtime.selectedThread.title,
            meta: runtime.selectedThread.cwd,
            status: runtime.selectedThread.status,
            details: [
              `modelProvider: ${runtime.selectedThread.modelProvider}`,
              `items: ${runtime.selectedThread.items.length}`,
              `path: ${runtime.threadRead?.thread.path ?? "未返回"}`,
            ],
            badges: ["thread/archive", "thread/delete"],
          },
        ] : []}
      />

      <SettingsDataList
        title="Recent threads"
        emptyLabel="thread/list 未返回会话。"
        items={threads.slice(0, 12).map((thread) => ({
          id: thread.id,
          label: thread.name ?? thread.preview ?? thread.id,
          meta: thread.cwd,
          status: thread.status.type,
          details: [
            `createdAt: ${formatDateSeconds(thread.createdAt)}`,
            `updatedAt: ${formatDateSeconds(thread.updatedAt)}`,
            `cliVersion: ${thread.cliVersion}`,
          ],
          badges: [thread.modelProvider, sourceLabel(thread.threadSource ?? thread.source)],
        }))}
      />

      <SettingsDataList
        title="Archived threads"
        emptyLabel="thread/list archived=true 未返回归档会话。"
        items={archivedThreads.slice(0, 24).map((thread) => ({
          id: `archived:${thread.id}`,
          label: thread.name ?? thread.preview ?? thread.id,
          meta: thread.cwd,
          status: thread.status.type,
          details: [
            `createdAt: ${formatDateSeconds(thread.createdAt)}`,
            `updatedAt: ${formatDateSeconds(thread.updatedAt)}`,
            `cliVersion: ${thread.cliVersion}`,
          ],
          badges: ["archived", thread.modelProvider, sourceLabel(thread.threadSource ?? thread.source)],
        }))}
      />

      {archivedThreads.length ? (
        <section className="settings-field-group">
          <h2>Archived thread actions</h2>
          <div className="settings-data-list">
            {archivedThreads.slice(0, 12).map((thread) => (
              <article className="settings-data-row" key={`${thread.id}:action`}>
                <div>
                  <strong>{thread.name ?? thread.preview ?? thread.id}</strong>
                  <p>{thread.cwd}</p>
                </div>
                <button type="button" onClick={() => void openArchivedThread(thread.id)}>
                  打开
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function LicenseTelemetrySettingsPanel({
  mode,
  runtime,
}: {
  mode: "licenses" | "telemetry";
  runtime: AppServerRuntimeController;
}) {
  const analytics = runtime.config?.config.analytics;
  const pluginCount = runtime.plugins?.marketplaces.reduce(
    (total, marketplace) => total + marketplace.plugins.length,
    0,
  ) ?? 0;
  const apps = runtime.apps?.data ?? [];

  if (mode === "telemetry") {
    return (
      <div className="settings-form-surface">
        <section className="settings-field-group">
          <header className="settings-card-header">
            <div>
              <h2>Telemetry and quality signals</h2>
              <p>读取真实 analytics config、错误状态和 usage 聚合；缺失项明确显示为未返回。</p>
            </div>
          </header>
          <div className="settings-metric-row">
            <div>
              <span>Analytics</span>
              <strong>{analytics ? JSON.stringify(analytics).slice(0, 80) : "未返回"}</strong>
            </div>
            <div>
              <span>Runtime errors</span>
              <strong>{Object.keys(runtime.errors).length}</strong>
            </div>
            <div>
              <span>Provider cost</span>
              <strong>{runtime.selectedThread?.usage.totalCostUsd ? `$${runtime.selectedThread.usage.totalCostUsd.toFixed(3)}` : "--"}</strong>
            </div>
            <div>
              <span>Cache hit</span>
              <strong>{runtime.selectedThread ? `${Math.round((runtime.selectedThread.usage.cacheReadTokens / Math.max(1, runtime.selectedThread.usage.promptTokens)) * 100)}%` : "--"}</strong>
            </div>
          </div>
        </section>
        <SettingsDataList
          title="Telemetry sources"
          emptyLabel="当前没有遥测来源状态。"
          items={[
            {
              id: "analytics-config",
              label: "Config analytics",
              meta: analytics ? JSON.stringify(analytics).slice(0, 320) : "analytics config 未返回",
              status: configOrigin(runtime, "analytics"),
              badges: ["config/read"],
            },
            {
              id: "usage-summary",
              label: "Thread usage summary",
              meta: runtime.selectedThread
                ? `${formatNumber(runtime.selectedThread.usage.promptTokens)} prompt tokens`
                : "未选择线程",
              status: runtime.selectedThread?.status ?? "empty",
              badges: ["thread/tokenUsage"],
            },
          ]}
        />
      </div>
    );
  }

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Licenses and third-party surface</h2>
            <p>当前客户端展示真实插件、Apps、MCP 和打包运行时来源；许可证正文由桌面分发清单提供。</p>
          </div>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>Plugins</span>
            <strong>{pluginCount}</strong>
          </div>
          <div>
            <span>Marketplaces</span>
            <strong>{runtime.plugins?.marketplaces.length ?? 0}</strong>
          </div>
          <div>
            <span>Apps</span>
            <strong>{apps.length}</strong>
          </div>
          <div>
            <span>MCP</span>
            <strong>{runtime.mcpServers?.data.length ?? 0}</strong>
          </div>
        </div>
      </section>
      <SettingsDataList
        title="Third-party components"
        emptyLabel="当前没有返回插件或 app 组件。"
        items={[
          ...(runtime.plugins?.marketplaces ?? []).flatMap((marketplace) =>
            marketplace.plugins.map((plugin) => ({
              id: `plugin:${marketplace.name}:${plugin.id}`,
              label: plugin.interface?.displayName ?? plugin.name,
              meta: marketplace.path ?? marketplace.name,
              status: plugin.version ?? plugin.localVersion ?? "version 未返回",
              badges: ["plugin", plugin.source.type],
            })),
          ),
          ...apps.map((app) => ({
            id: `app:${app.id}`,
            label: app.name,
            meta: app.description ?? app.distributionChannel ?? app.id,
            status: app.appMetadata?.version ?? "version 未返回",
            badges: ["app", app.isEnabled ? "enabled" : "disabled"],
          })),
        ]}
      />
    </div>
  );
}

export function VersionSettingsPanel({
  mode,
  runtime,
}: {
  mode: "updates" | "version";
  runtime: AppServerRuntimeController;
}) {
  const desktopRuntime = runtime.connection.desktopRuntime;
  const providerCount = runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0;
  const pluginCount = runtime.plugins?.marketplaces.reduce(
    (total, marketplace) => total + marketplace.plugins.length,
    0,
  ) ?? 0;
  const skillCount = runtime.skills?.data.reduce(
    (total, entry) => total + entry.skills.length,
    0,
  ) ?? 0;
  const mcpCount = runtime.mcpServers?.data.length ?? 0;
  const runtimeNeedsInstall = Boolean(
    desktopRuntime
      && desktopRuntime.appServerManaged
      && desktopRuntime.runtimeManifest
      && !desktopRuntime.runtimeExists,
  );

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>{mode === "updates" ? "桌面分发状态" : "桌面版本信息"}</h2>
            <p>展示当前桌面壳、内置运行时、app-server 握手版本和核心能力计数，全部来自真实运行时。</p>
          </div>
          <button type="button" onClick={() => void runtime.refreshCapabilityState()}>
            刷新
          </button>
        </header>
        {runtimeNeedsInstall ? (
          <p className="integration-note">
            当前桌面壳已检测到 runtime manifest，但目标平台二进制尚未进入 <code>resources/bin</code>。
            分发前仍需完成 runtime build / stage。
          </p>
        ) : null}
        <div className="settings-metric-row">
          <div>
            <span>客户端版本</span>
            <strong>{desktopRuntime?.appVersion ?? "未返回"}</strong>
          </div>
          <div>
            <span>App-server</span>
            <strong>{runtime.connection.userAgent ?? "未返回"}</strong>
          </div>
          <div>
            <span>运行模式</span>
            <strong>{desktopRuntimeMode(runtime)}</strong>
          </div>
          <div>
            <span>Runtime</span>
            <strong>{desktopRuntime ? (desktopRuntime.runtimeExists ? "ready" : "missing") : "未检测到"}</strong>
          </div>
        </div>
      </section>

      <SettingsDataList
        title="Desktop build"
        emptyLabel="当前未检测到 Electron desktop runtime。"
        items={desktopRuntime ? [
          {
            id: "desktop-build",
            label: desktopRuntime.appName,
            meta: desktopRuntime.runtimeCommand,
            status: desktopRuntime.appVersion,
            details: [
              `App ID: ${desktopRuntime.appId}`,
              `Protocol: ${desktopRuntime.protocol} (${desktopRuntime.protocolRegistered ? "registered" : "not registered"})`,
              `Desktop PID: ${desktopRuntime.processId}`,
              `Desktop exe: ${desktopRuntime.exePath}`,
              `Logs path: ${desktopRuntime.logsPath}`,
              `Renderer: ${desktopRuntimeMode(runtime)}`,
              `CLI source: ${desktopRuntime.runtimeCommandSource}`,
              `Expected runtime: ${desktopRuntime.expectedRuntimePath}`,
              `Manifest path: ${desktopRuntime.runtimeManifestPath}`,
              `Manifest: ${desktopRuntime.runtimeManifest ? `${desktopRuntime.runtimeManifest.profile} ${desktopRuntime.runtimeManifest.platform}/${desktopRuntime.runtimeManifest.arch}` : "未读取"}`,
              `WS: ${desktopRuntime.appServerWsUrl}`,
              `Deep links: ${desktopRuntime.pendingDeepLinks.join(", ") || "none"}`,
            ],
            badges: [
              desktopRuntime.isPackaged ? "packaged" : "development",
              desktopRuntime.appServerManaged ? "managed app-server" : "external app-server",
              desktopRuntime.runtimeExists ? "runtime exists" : "runtime missing",
            ],
          },
        ] : []}
      />

      <SettingsDataList
        title={mode === "updates" ? "Installed surface" : "Component versions"}
        emptyLabel="当前没有可展示的组件状态。"
        items={[
          {
            id: "app-server-version",
            label: "app-server handshake",
            meta: runtime.connection.url,
            status: runtime.connection.userAgent ?? "未返回",
            badges: [runtime.connection.status],
          },
          {
            id: "runtime-surface",
            label: "Desktop surface",
            meta: `${providerCount} providers · ${mcpCount} MCP · ${pluginCount} plugins · ${skillCount} skills`,
            status: runtime.connection.platformOs ?? "未返回",
            badges: [desktopRuntime?.platform ?? "未返回平台"],
          },
          {
            id: "docs-index",
            label: "OpenHarmony docs index",
            meta: runtime.docsSummary?.sourceRepository ?? runtime.errors["hcodeDocs/index/summary"] ?? "未返回",
            status: runtime.docsSummary?.sourceCommit ?? "未返回",
            badges: [runtime.docsSummary ? `${runtime.docsSummary.documentCount} docs` : "not indexed"],
          },
        ]}
      />
    </div>
  );
}
