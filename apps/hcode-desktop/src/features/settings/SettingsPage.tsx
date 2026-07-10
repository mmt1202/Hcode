import { useEffect, useMemo, useState } from "react";
import { settingsDefaultFields } from "./settingsDefaultContent";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { JsonValue } from "../../generated/app-server/serde_json/JsonValue";
import type { SettingsPageDefinition } from "./settingsTypes";
import { BotSettings } from "./pages/BotSettings";
import { McpSettings } from "./pages/McpSettings";
import { MemoryKnowledgeSettings } from "./pages/MemoryKnowledgeSettings";
import { ModelProviderSettings } from "./pages/ModelProviderSettings";
import { PluginsSettings } from "./pages/PluginsSettings";
import { SecretsSettings } from "./pages/SecretsSettings";
import { SettingsDataList } from "./pages/SettingsDataList";
import { SettingsFieldGroup } from "./pages/SettingsFieldGroup";
import { SkillsSettings } from "./pages/SkillsSettings";
import { readRecentWorkspaces } from "../layout/recentWorkspaces";
import {
  appServerModeLabel,
  appServerProcessLabel,
  booleanStatusLabel,
  desktopPackageLabel,
  protocolRegistrationLabel,
  rendererModeLabel,
  runtimeCommandSourceLabel,
} from "../hcode/desktopRuntimeLabels";
import {
  AppGallerySettingsPanel,
  ArchiveSettingsPanel,
  CorePreferencesSettingsPanel,
  DiagnosticsSettingsPanel,
  DocsSettingsPanel,
  HarmonySettingsPanel,
  LicenseTelemetrySettingsPanel,
  MigrationSettingsPanel,
  VersionSettingsPanel,
} from "./pages/ProductSettingsPanels";
import { selectThreadActivityStats } from "../threads/threadActivityStats";
import { selectCacheHitPercent } from "../threads/threadSelectors";

function formatCost(totalCostUsd: number) {
  return totalCostUsd > 0 ? `$${totalCostUsd.toFixed(3)}` : "--";
}

function formatNumber(value: number | bigint | null | undefined) {
  if (value === null || value === undefined) return "--";
  if (typeof value === "bigint") return value.toLocaleString("zh-CN");
  return new Intl.NumberFormat("zh-CN").format(value);
}

function formatBoolean(value: boolean | null | undefined) {
  if (value === null || value === undefined) return "未返回";
  return value ? "允许" : "禁止";
}

function formatList(value: string[] | null | undefined) {
  return value && value.length > 0 ? value.join(", ") : "未返回";
}

function formatUnixSeconds(value: number | null | undefined) {
  if (!value) return "--";
  return new Date(value * 1000).toLocaleString("zh-CN");
}

function formatUnixMillis(value: number | bigint | null | undefined) {
  if (!value) return "--";
  const millis = typeof value === "bigint" ? Number(value) : value;
  return new Date(millis).toLocaleString("zh-CN");
}

function selectWorkspacePath(runtime: AppServerRuntimeController) {
  return runtime.selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
}

function accountLabel(runtime: AppServerRuntimeController) {
  const account = runtime.account?.account;
  if (!account) return "未返回账户";
  if (account.type === "chatgpt") return "HCode 不使用账号登录";
  if (account.type === "amazonBedrock") return `Amazon Bedrock · ${account.credentialSource}`;
  return "API key";
}

function authStatusLabel(runtime: AppServerRuntimeController) {
  const status = runtime.authStatus;
  if (!status) return "未返回";
  const method = status.authMethod ?? "none";
  return `${method} · HCode provider key path`;
}

const configWritePages = new Set(["general", "appearance", "permissions", "environment", "profile"]);

const configWriteOptions = [
  { keyPath: "approval_policy", label: "默认审批模式", type: "select", values: ["untrusted", "on-request", "never"] },
  { keyPath: "sandbox_mode", label: "Sandbox 模式", type: "select", values: ["read-only", "workspace-write", "danger-full-access"] },
  { keyPath: "model_reasoning_effort", label: "Reasoning effort", type: "select", values: ["low", "medium", "high"] },
  { keyPath: "web_search", label: "Web search", type: "select", values: ["disabled", "cached", "indexed", "live"] },
  { keyPath: "model", label: "默认模型", type: "text", values: [] },
  { keyPath: "model_provider", label: "默认 Provider", type: "text", values: [] },
] as const;

type DesktopRuntimeInfo = NonNullable<AppServerRuntimeController["connection"]["desktopRuntime"]>;

function runtimeBinaryState(desktopRuntime: DesktopRuntimeInfo | null | undefined) {
  if (!desktopRuntime) return "未检测到桌面壳";
  if (!desktopRuntime.appServerManaged) return "外部 app-server";
  return desktopRuntime.runtimeExists ? "runtime 已就绪" : "缺少预期 runtime";
}

function runtimeManifestSummary(desktopRuntime: DesktopRuntimeInfo | null | undefined) {
  const manifest = desktopRuntime?.runtimeManifest;
  if (!manifest) return "manifest 未加载";
  return `${manifest.profile} · ${manifest.platform}/${manifest.arch} · ${manifest.binaries.length} binaries`;
}

function runtimeDiagnosticsDetails(desktopRuntime: DesktopRuntimeInfo) {
  const manifest = desktopRuntime.runtimeManifest;
  return [
    `App ID: ${desktopRuntime.appId}`,
    `Protocol: ${desktopRuntime.protocol} (${desktopRuntime.protocolRegistered ? "已注册" : "未注册"})`,
    `Desktop PID: ${desktopRuntime.processId}`,
    `Desktop exe: ${desktopRuntime.exePath}`,
    `Logs path: ${desktopRuntime.logsPath}`,
    `Expected runtime: ${desktopRuntime.expectedRuntimePath}`,
    `Runtime exists: ${booleanStatusLabel(desktopRuntime.runtimeExists)}`,
    `Manifest path: ${desktopRuntime.runtimeManifestPath}`,
    `Manifest: ${manifest ? `${manifest.profile} ${manifest.platform}/${manifest.arch}` : "未加载"}`,
    `Binaries: ${manifest?.binaries.join(", ") || "未返回"}`,
    `Platform dir: ${desktopRuntime.runtimePlatformDir}`,
    `Deep links: ${desktopRuntime.pendingDeepLinks.length}`,
    `Workspace files: ${desktopRuntime.pendingWorkspaceFiles.length}`,
  ];
}

function currentConfigValue(runtime: AppServerRuntimeController, keyPath: string) {
  const value = runtime.config?.config[keyPath];
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function ConfigWritePanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const [keyPath, setKeyPath] = useState<string>(configWriteOptions[0].keyPath);
  const selectedOption = useMemo(
    () => configWriteOptions.find((option) => option.keyPath === keyPath) ?? configWriteOptions[0],
    [keyPath],
  );
  const [value, setValue] = useState(currentConfigValue(runtime, selectedOption.keyPath));
  const [saveState, setSaveState] = useState<string | null>(null);

  useEffect(() => {
    const current = currentConfigValue(runtime, selectedOption.keyPath);
    setValue(current || selectedOption.values[0] || "");
  }, [runtime.config, selectedOption]);

  async function saveConfigValue() {
    const nextValue = value.trim();
    if (!nextValue) {
      setSaveState("配置值不能为空");
      return;
    }

    setSaveState("正在调用 config/value/write...");
    try {
      const response = await runtime.writeConfigValue({
        expectedVersion: null,
        filePath: null,
        keyPath: selectedOption.keyPath,
        mergeStrategy: "replace",
        value: nextValue as JsonValue,
      });
      setSaveState(`已保存到 ${response.filePath}，version ${response.version}`);
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "保存配置失败");
    }
  }

  return (
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div>
          <h2>配置写入</h2>
          <p>
            通过真实 <code>config/value/write</code> 写入 HCode 配置，保存后重新读取
            <code> config/read</code>。
          </p>
        </div>
        <button type="button" onClick={() => void saveConfigValue()}>
          保存
        </button>
      </header>
      <div className="settings-inline-form">
        <label>
          <span>Key</span>
          <select value={keyPath} onChange={(event) => setKeyPath(event.target.value)}>
            {configWriteOptions.map((option) => (
              <option key={option.keyPath} value={option.keyPath}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Value</span>
          {selectedOption.type === "select" ? (
            <select value={value} onChange={(event) => setValue(event.target.value)}>
              {selectedOption.values.map((optionValue) => (
                <option key={optionValue} value={optionValue}>
                  {optionValue}
                </option>
              ))}
            </select>
          ) : (
            <input value={value} onChange={(event) => setValue(event.target.value)} />
          )}
        </label>
      </div>
      {saveState ? <p className="integration-note">{saveState}</p> : null}
    </section>
  );
}

function PermissionsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const requirements = runtime.configRequirements?.requirements;
  const allowedProfiles = requirements?.allowedPermissionProfiles
    ? Object.entries(requirements.allowedPermissionProfiles).map(([id, allowed]) => `${id}:${allowed ? "allow" : "deny"}`)
    : [];
  const pendingApprovals = runtime.pendingApprovals.filter((approval) => approval.threadId === runtime.selectedThreadId);
  const activePermissionProfile = runtime.configRequirements?.requirements?.defaultPermissions
    ?? runtime.config?.config.default_permissions
    ?? "未返回";
  const sandboxMode = runtime.config?.config.sandbox_mode;
  const sandboxWorkspaceWrite = runtime.config?.config.sandbox_workspace_write;
  const sandboxLabel = sandboxMode === "workspace-write"
    ? `workspace-write · ${sandboxWorkspaceWrite?.writable_roots.length ?? 0} roots · network ${sandboxWorkspaceWrite?.network_access ? "on" : "off"}`
    : sandboxMode === "read-only"
      ? "read-only"
      : sandboxMode === "danger-full-access"
        ? "danger-full-access"
        : sandboxMode ?? "未返回";

  return (
    <>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Permission runtime</h2>
            <p>展示当前线程实际使用的审批策略、sandbox、安全边界和待处理审批，不只是静态 requirements。</p>
          </div>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>Approval policy</span>
            <strong>{runtime.config?.config.approval_policy ?? "未返回"}</strong>
          </div>
          <div>
            <span>Sandbox</span>
            <strong>{sandboxLabel}</strong>
          </div>
          <div>
            <span>Permission profile</span>
            <strong>{activePermissionProfile}</strong>
          </div>
          <div>
            <span>Pending approvals</span>
            <strong>{pendingApprovals.length}</strong>
          </div>
        </div>
        <div className="settings-metric-row">
          <div>
            <span>Remote control</span>
            <strong>{formatBoolean(requirements?.allowRemoteControl)}</strong>
          </div>
          <div>
            <span>Locked computer use</span>
            <strong>{formatBoolean(requirements?.computerUse?.allowLockedComputerUse)}</strong>
          </div>
          <div>
            <span>Windows sandbox</span>
            <strong>{runtime.windowsSandboxReadiness?.status ?? "未返回"}</strong>
          </div>
          <div>
            <span>Web search</span>
            <strong>{runtime.config?.config.web_search ?? "未返回"}</strong>
          </div>
        </div>
      </section>

      <SettingsDataList
        title="Pending approvals"
        emptyLabel="当前线程没有待处理审批请求。"
        items={pendingApprovals.map((approval) => ({
          id: String(approval.id),
          label: approval.title,
          meta: approval.description,
          status: approval.method,
          details: [
            `thread: ${approval.threadId}`,
            `turn: ${approval.turnId}`,
            `item: ${approval.itemId}`,
          ],
          badges: ["approval", approval.method],
        }))}
      />

      {pendingApprovals.length ? (
        <section className="settings-field-group">
          <h2>审批动作</h2>
          <div className="settings-data-list">
            {pendingApprovals.map((approval) => (
              <article className="settings-data-row" key={`${approval.id}:action`}>
                <div>
                  <strong>{approval.title}</strong>
                  <p>{approval.description}</p>
                </div>
                <div className="settings-row-actions">
                  <button type="button" onClick={() => runtime.answerApproval(approval.id, "accept")}>
                    允许
                  </button>
                  <button type="button" onClick={() => runtime.answerApproval(approval.id, "decline")}>
                    拒绝
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <SettingsDataList
        title="Permission profiles"
        emptyLabel="app-server 未返回 permission profile。"
        items={(runtime.permissionProfiles?.data ?? []).map((profile) => ({
          id: profile.id,
          label: profile.id,
          meta: profile.description ?? "无描述",
          status: profile.allowed ? "allowed" : "blocked",
          badges: ["permissionProfile/list"],
        }))}
      />
      <SettingsDataList
        title="Config requirements"
        emptyLabel="app-server 未返回 requirements。"
        items={requirements ? [
          {
            id: "approval",
            label: "Approval / sandbox policy",
            meta: `approval: ${formatList(requirements.allowedApprovalPolicies)} · sandbox: ${formatList(requirements.allowedSandboxModes)}`,
            status: requirements.defaultPermissions ?? "未返回默认权限",
            badges: ["configRequirements/read"],
          },
          {
            id: "web-search",
            label: "Web search / hooks / appshots",
            meta: `web search: ${formatList(requirements.allowedWebSearchModes)} · managed hooks: ${formatBoolean(requirements.allowManagedHooksOnly)}`,
            status: `appshots ${formatBoolean(requirements.allowAppshots)}`,
            badges: ["requirements"],
          },
          {
            id: "models",
            label: "Models / residency / computer use",
            meta: `residency: ${requirements.enforceResidency ?? "未返回"} · computer use: ${formatBoolean(requirements.computerUse?.allowLockedComputerUse)}`,
            status: requirements.models?.newThread
              ? `${requirements.models.newThread.model ?? "default model"} / ${requirements.models.newThread.modelReasoningEffort ?? "default effort"}`
              : "no model defaults",
            badges: allowedProfiles.slice(0, 4),
          },
        ] : []}
      />
    </>
  );
}

function HooksPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const hookEntries = runtime.hooks?.data ?? [];
  const hooks = hookEntries.flatMap((entry) => entry.hooks.map((hook) => ({ entry, hook })));
  const warnings = hookEntries.flatMap((entry) => entry.warnings.map((warning, index) => ({ entry, id: `${entry.cwd}:warning:${index}`, warning })));
  const errors = hookEntries.flatMap((entry) => entry.errors.map((error, index) => ({ entry, error, id: `${entry.cwd}:error:${index}` })));

  return (
    <>
      <SettingsDataList
        title="Hooks"
        emptyLabel="app-server 当前没有返回 hooks。"
        items={hooks.map(({ entry, hook }) => ({
          id: `${entry.cwd}:${hook.key}`,
          label: hook.key,
          meta: hook.command ?? hook.statusMessage ?? hook.sourcePath,
          status: hook.enabled ? hook.trustStatus : "disabled",
          details: [
            `event: ${hook.eventName}`,
            `handler: ${hook.handlerType}`,
            `matcher: ${hook.matcher ?? "*"}`,
            `source: ${hook.source}`,
            `cwd: ${entry.cwd}`,
          ],
          badges: [hook.isManaged ? "managed" : "user", hook.pluginId ?? "workspace"],
        }))}
      />
      <SettingsDataList
        title="Hook warnings / errors"
        emptyLabel="hooks/list 没有返回 warning 或 error。"
        items={[
          ...warnings.map(({ entry, id, warning }) => ({
            id,
            label: "Warning",
            meta: warning,
            status: entry.cwd,
            badges: ["warning"],
          })),
          ...errors.map(({ entry, error, id }) => ({
            id,
            label: error.path,
            meta: error.message,
            status: entry.cwd,
            badges: ["error"],
          })),
        ]}
      />
    </>
  );
}

function EnvironmentPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const readiness = runtime.windowsSandboxReadiness?.status ?? "未返回";
  const desktopRuntime = runtime.connection.desktopRuntime;

  return (
    <>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Desktop runtime</h2>
            <p>来自 Electron preload 的真实桌面壳信息，用于区分 packaged desktop、开发 renderer 和外部 app-server。</p>
          </div>
          <span className="settings-state-pill">{desktopRuntime ? "Electron bridge" : "未检测到桌面壳"}</span>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>App-server</span>
            <strong>{appServerModeLabel(desktopRuntime)}</strong>
          </div>
          <div>
            <span>Runtime source</span>
            <strong>{desktopRuntime ? runtimeCommandSourceLabel(desktopRuntime.runtimeCommandSource) : "未返回"}</strong>
          </div>
          <div>
            <span>Renderer</span>
            <strong>{rendererModeLabel(desktopRuntime)}</strong>
          </div>
          <div>
            <span>Process</span>
            <strong>{appServerProcessLabel(desktopRuntime)}</strong>
          </div>
        </div>
        <div className="settings-metric-row">
          <div>
            <span>Runtime binary</span>
            <strong>{runtimeBinaryState(desktopRuntime)}</strong>
          </div>
          <div>
            <span>Manifest</span>
            <strong>{runtimeManifestSummary(desktopRuntime)}</strong>
          </div>
          <div>
            <span>Platform dir</span>
            <strong>{desktopRuntime?.runtimePlatformDir ?? "未返回"}</strong>
          </div>
          <div>
            <span>Launch mode</span>
            <strong>{desktopPackageLabel(desktopRuntime)}</strong>
          </div>
        </div>
        <div className="settings-metric-row">
          <div>
            <span>Protocol</span>
            <strong>{protocolRegistrationLabel(desktopRuntime)}</strong>
          </div>
          <div>
            <span>App ID</span>
            <strong>{desktopRuntime?.appId ?? "未返回"}</strong>
          </div>
          <div>
            <span>Desktop PID</span>
            <strong>{desktopRuntime?.processId ?? "未返回"}</strong>
          </div>
          <div>
            <span>Deep links</span>
            <strong>{desktopRuntime?.pendingDeepLinks.length ?? 0}</strong>
          </div>
          <div>
            <span>Workspace files</span>
            <strong>{desktopRuntime?.pendingWorkspaceFiles.length ?? 0}</strong>
          </div>
        </div>
        <SettingsDataList
          title="Runtime command"
          emptyLabel="Electron preload 没有返回 runtime command。"
          items={desktopRuntime ? [
            {
              id: desktopRuntime.runtimeCommand,
              label: desktopRuntime.runtimeCommand,
              meta: `${desktopRuntime.platform} · ${desktopRuntime.runtimePlatformDir}`,
              status: desktopRuntime.appServerWsUrl,
              details: runtimeDiagnosticsDetails(desktopRuntime),
              badges: [desktopRuntime.runtimeCommandSource, desktopRuntime.isPackaged ? "packaged" : "development"],
            },
          ] : []}
        />
        <SettingsDataList
          title="Desktop shell"
          emptyLabel="Electron preload 没有返回桌面壳诊断。"
          items={desktopRuntime ? [
            {
              id: desktopRuntime.exePath,
              label: desktopRuntime.appName,
              meta: desktopRuntime.exePath,
              status: desktopRuntime.appVersion,
              details: [
                `Logs path: ${desktopRuntime.logsPath}`,
                `Protocol: ${desktopRuntime.protocol}`,
                `Protocol registered: ${booleanStatusLabel(desktopRuntime.protocolRegistered)}`,
                `Desktop PID: ${desktopRuntime.processId}`,
                `Pending deep links: ${desktopRuntime.pendingDeepLinks.join(", ") || "未收到"}`,
                `Pending .hcode files: ${desktopRuntime.pendingWorkspaceFiles.join(", ") || "未收到"}`,
              ],
              badges: [desktopRuntime.appId, desktopPackageLabel(desktopRuntime)],
            },
          ] : []}
        />
        <SettingsDataList
          title="Desktop deep links"
          emptyLabel="当前桌面壳没有收到 hcode:// 协议唤起。"
          items={(desktopRuntime?.pendingDeepLinks ?? []).slice().reverse().map((link) => ({
            id: link,
            label: link,
            meta: protocolRegistrationLabel(desktopRuntime),
            status: "已记录",
            badges: ["hcode://"],
          }))}
        />
        <SettingsDataList
          title="Desktop file associations"
          emptyLabel="当前桌面壳没有收到 .hcode 文件打开事件。"
          items={(desktopRuntime?.pendingWorkspaceFiles ?? []).slice().reverse().map((filePath) => ({
            id: filePath,
            label: filePath,
            meta: "桌面壳已接收，若文件内包含 hcode:// 或 threadId/cwd/view JSON 会自动跳转",
            status: "已接收",
            badges: ["fileAssociation", "deepLinkAware"],
          }))}
        />
        <SettingsDataList
          title="Runtime manifest"
          emptyLabel="当前桌面壳没有读取到 runtime-manifest.json。"
          items={desktopRuntime?.runtimeManifest ? [
            {
              id: desktopRuntime.runtimeManifestPath,
              label: `${desktopRuntime.runtimeManifest.profile} runtime manifest`,
              meta: `${desktopRuntime.runtimeManifest.platform}/${desktopRuntime.runtimeManifest.arch}`,
              status: `${desktopRuntime.runtimeManifest.binaries.length} binaries`,
              details: [
                `Manifest path: ${desktopRuntime.runtimeManifestPath}`,
                `Expected runtime: ${desktopRuntime.expectedRuntimePath}`,
                `Binaries: ${desktopRuntime.runtimeManifest.binaries.join(", ") || "未返回"}`,
              ],
              badges: [
                desktopRuntime.isPackaged ? "已打包" : "开发调试",
                desktopRuntime.runtimeExists ? "runtime 已存在" : "runtime 缺失",
              ],
            },
          ] : []}
        />
      </section>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Windows sandbox</h2>
            <p>读取真实 <code>windowsSandbox/readiness</code>，可从桌面端启动 setup。</p>
          </div>
          <div className="settings-button-row">
            <button type="button" onClick={() => void runtime.startWindowsSandboxSetup({ cwd: runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? null, mode: "unelevated" })}>
              普通设置
            </button>
            <button type="button" onClick={() => void runtime.startWindowsSandboxSetup({ cwd: runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? null, mode: "elevated" })}>
              管理员设置
            </button>
          </div>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>Readiness</span>
            <strong>{readiness}</strong>
          </div>
          <div>
            <span>Platform</span>
            <strong>{runtime.connection.platformOs ?? "未返回"}</strong>
          </div>
          <div>
            <span>Workspace</span>
            <strong>{runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "未选择工作区"}</strong>
          </div>
        </div>
      </section>
      <SettingsDataList
        title="Toolchain"
        emptyLabel="hcodeSettings/read 未返回工具链状态。"
        items={(runtime.hcodeSettings?.toolchainReports ?? []).map((report) => ({
          id: report.tool,
          label: report.tool,
          meta: (report.detected?.resolvedPath ?? report.candidateCommands.join(", ")) || "未检测到路径",
          status: report.status,
          badges: [report.status],
        }))}
      />
    </>
  );
}

function UsageSettingsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const usage = runtime.accountUsage;
  const summary = usage?.summary;
  const rate = runtime.accountRateLimits?.rateLimits;
  const thread = runtime.selectedThread;
  const threadUsage = thread?.usage ?? null;
  const activityStats = selectThreadActivityStats(thread, runtime.pendingApprovals);
  const cacheHit = thread ? selectCacheHitPercent(thread) : null;
  const contextLeft = thread ? Math.max(0, Math.round(((thread.usage.contextWindow - thread.usage.promptTokens - thread.usage.completionTokens) / Math.max(thread.usage.contextWindow, 1)) * 100)) : null;
  const cacheMiss = threadUsage ? Math.max(0, threadUsage.promptTokens - threadUsage.cacheReadTokens) : 0;

  return (
    <>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Thread context and cost</h2>
            <p>来自当前真实线程 usage 和 thread/tokenUsage 事件，展示 Reasonix 风格上下文、缓存命中和费用统计。</p>
          </div>
          <span className="settings-state-pill">{thread?.status ?? "no thread"}</span>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>Context left</span>
            <strong>{contextLeft === null ? "--" : `${contextLeft}%`}</strong>
          </div>
          <div>
            <span>Cache hit</span>
            <strong>{cacheHit === null ? "--" : `${cacheHit}%`}</strong>
          </div>
          <div>
            <span>Cost</span>
            <strong>{threadUsage ? formatCost(threadUsage.totalCostUsd) : "--"}</strong>
          </div>
          <div>
            <span>Tool activity</span>
            <strong>{activityStats.toolActivityCount}</strong>
          </div>
        </div>
      </section>

      <SettingsDataList
        title="Thread usage breakdown"
        emptyLabel="当前没有选中线程，无法展示线程级 token 统计。"
        items={threadUsage && thread ? [
          {
            id: "context-window",
            label: "Context window",
            meta: `${formatNumber(threadUsage.promptTokens)} prompt · ${formatNumber(threadUsage.completionTokens)} completion · ${formatNumber(threadUsage.reasoningTokens)} reasoning`,
            status: `${formatNumber(threadUsage.contextWindow)} window`,
            details: [
              `cacheRead: ${formatNumber(threadUsage.cacheReadTokens)}`,
              `cacheWrite: ${formatNumber(threadUsage.cacheWriteTokens)}`,
              `cacheMiss: ${formatNumber(cacheMiss)}`,
              `contextLeft: ${contextLeft}%`,
            ],
            badges: ["thread/tokenUsage", "context"],
          },
          {
            id: "activity",
            label: "Tool / trace activity",
            meta: `${activityStats.commandCount} commands · ${activityStats.toolCallCount} tool calls · ${activityStats.approvalCount} approvals`,
            status: `${activityStats.traceCount} trace`,
            details: [
              `plans: ${activityStats.planCount}`,
              `reasoning: ${activityStats.reasoningCount}`,
              `events: ${activityStats.eventCount}`,
              `diffs: ${activityStats.diffCount}`,
            ],
            badges: ["activity", thread.status ?? "idle"],
          },
        ] : []}
      />

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Account usage</h2>
            <p>读取真实 <code>account/read</code>、<code>account/usage/read</code> 和 <code>account/rateLimits/read</code>；HCode 仍以用户自填 Provider key 为主。</p>
          </div>
          <button type="button" onClick={() => void runtime.refreshAccountState()}>
            刷新
          </button>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>Account</span>
            <strong>{accountLabel(runtime)}</strong>
          </div>
          <div>
            <span>Lifetime tokens</span>
            <strong>{formatNumber(summary?.lifetimeTokens)}</strong>
          </div>
          <div>
            <span>Peak daily</span>
            <strong>{formatNumber(summary?.peakDailyTokens)}</strong>
          </div>
          <div>
            <span>Current streak</span>
            <strong>{formatNumber(summary?.currentStreakDays)} 天</strong>
          </div>
        </div>
      </section>
      <SettingsDataList
        title="Auth source"
        emptyLabel="getAuthStatus 未返回认证状态。"
        items={runtime.authStatus ? [{
          id: "auth-status",
          label: "HCode provider-first auth",
          meta: authStatusLabel(runtime),
          status: runtime.authStatus.requiresOpenaiAuth ? "optional" : "provider key",
          details: [`tokenReturned: ${runtime.authStatus.authToken ? "yes" : "no"}`],
          badges: ["getAuthStatus", "hcodeProvider"],
        }] : []}
      />

      <SettingsDataList
        title="Rate limits"
        emptyLabel="account/rateLimits/read 未返回限制。"
        items={rate ? [
          {
            id: "primary",
            label: rate.limitName ?? rate.limitId ?? "primary",
            meta: `primary ${rate.primary?.usedPercent ?? 0}% · secondary ${rate.secondary?.usedPercent ?? 0}%`,
            status: rate.rateLimitReachedType ?? "available",
            details: [
              `primary reset: ${formatUnixSeconds(rate.primary?.resetsAt)}`,
              `secondary reset: ${formatUnixSeconds(rate.secondary?.resetsAt)}`,
              `credits: ${rate.credits?.unlimited ? "unlimited" : rate.credits?.balance ?? "--"}`,
              `plan: ${rate.planType ?? "--"}`,
            ],
            badges: ["account/rateLimits/read"],
          },
        ] : []}
      />
      <SettingsDataList
        title="Daily token buckets"
        emptyLabel="account/usage/read 未返回 daily buckets。"
        items={(usage?.dailyUsageBuckets ?? []).slice(-14).reverse().map((bucket) => ({
          id: bucket.startDate,
          label: bucket.startDate,
          meta: `${formatNumber(bucket.tokens)} tokens`,
          status: "daily",
          badges: ["usage"],
        }))}
      />
    </>
  );
}

function ExperimentalFeaturesPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const [status, setStatus] = useState<string | null>(null);

  async function toggleFeature(name: string, enabled: boolean) {
    setStatus(`${name}...`);
    try {
      await runtime.setExperimentalFeatureEnablement({ enablement: { [name]: enabled } });
      setStatus(`${name} 已${enabled ? "启用" : "关闭"}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "实验功能保存失败");
    }
  }

  return (
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div>
          <h2>Experimental features</h2>
          <p>来自真实 <code>experimentalFeature/list</code>，切换时调用 <code>experimentalFeature/enablement/set</code>。</p>
        </div>
        <button type="button" onClick={() => void runtime.refreshCapabilityState()}>
          刷新
        </button>
      </header>
      {status ? <p className="integration-note">{status}</p> : null}
      <div className="settings-data-list">
        {(runtime.experimentalFeatures?.data ?? []).map((feature) => (
          <article className="settings-data-row" key={feature.name}>
            <div>
              <strong>{feature.displayName ?? feature.name}</strong>
              <p>{feature.description ?? feature.announcement ?? feature.name}</p>
              <div className="settings-chip-row">
                <span>{feature.stage}</span>
                <span>{feature.defaultEnabled ? "default on" : "default off"}</span>
              </div>
            </div>
            <button
              type="button"
              aria-pressed={feature.enabled}
              onClick={() => void toggleFeature(feature.name, !feature.enabled)}
            >
              {feature.enabled ? "关闭" : "启用"}
            </button>
          </article>
        ))}
      </div>
      {runtime.experimentalFeatures?.data.length === 0 ? <p className="integration-note">app-server 未返回 experimental features。</p> : null}
    </section>
  );
}

function CapabilityRefreshPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const [status, setStatus] = useState<string | null>(null);

  async function refresh() {
    setStatus("正在刷新 app-server 能力状态...");
    try {
      await runtime.refreshCapabilityState();
      setStatus("能力状态已刷新");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "刷新失败");
    }
  }

  return (
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div>
          <h2>Runtime refresh</h2>
          <p>刷新 MCP、Skills、Plugins、模型、权限、hooks、Windows sandbox 和实验功能状态。</p>
        </div>
        <button type="button" onClick={() => void refresh()}>
          刷新
        </button>
      </header>
      {status ? <p className="integration-note">{status}</p> : null}
    </section>
  );
}

function DataImportPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const [status, setStatus] = useState<string | null>(null);
  const detected = runtime.externalAgentConfigDetection?.items ?? [];
  const histories = runtime.externalAgentConfigImportHistories?.data ?? [];
  const importStatus = runtime.externalAgentConfigImportStatus;

  async function detect() {
    const workspacePath = selectWorkspacePath(runtime);
    if (!workspacePath) {
      setStatus("请选择工作区后再检测外部 AI 应用配置");
      return;
    }
    setStatus("正在检测外部 AI 应用配置...");
    try {
      const response = await runtime.detectExternalAgentConfig({ cwds: [workspacePath], includeHome: true });
      setStatus(`${response.items.length} 项可导入配置`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "检测失败");
    }
  }

  async function importDetected() {
    if (detected.length === 0) {
      setStatus("没有可导入配置");
      return;
    }

    setStatus("正在导入外部配置...");
    try {
      const response = await runtime.importExternalAgentConfig({ migrationItems: detected, source: "hcode-desktop" });
      setStatus(`导入任务 ${response.importId}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "导入失败");
    }
  }

  return (
    <>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>External agent import</h2>
            <p>通过真实 <code>externalAgentConfig/detect</code> 和 <code>externalAgentConfig/import</code> 导入其他 AI 应用配置。</p>
          </div>
          <div className="settings-button-row">
            <button type="button" onClick={() => void detect()}>检测</button>
            <button type="button" onClick={() => void importDetected()}>导入</button>
            <button type="button" onClick={() => void runtime.readExternalAgentImportHistories()}>历史</button>
          </div>
        </header>
        {status ? <p className="integration-note">{status}</p> : null}
      </section>
      <SettingsDataList
        title="Current import status"
        emptyLabel="当前没有正在运行或刚完成的导入任务。"
        items={importStatus ? importStatus.itemTypeResults.map((result) => ({
          id: `${importStatus.importId}:${result.itemType}`,
          label: result.itemType,
          meta: `${result.successes.length} success · ${result.failures.length} failure`,
          status: importStatus.completed ? "completed" : "running",
          details: [
            `importId: ${importStatus.importId}`,
            `successes: ${result.successes.map((item) => item.target ?? item.source ?? item.cwd ?? item.itemType).join(", ") || "--"}`,
            `failures: ${result.failures.map((item) => item.message).join(" | ") || "--"}`,
          ],
          badges: ["externalAgentConfig", importStatus.completed ? "completed" : "progress"],
        })) : []}
      />
      <SettingsDataList
        title="Detected migration items"
        emptyLabel="尚未检测到可导入配置。"
        items={detected.map((item, index) => ({
          id: `${item.itemType}:${item.cwd ?? "home"}:${index}`,
          label: item.description,
          meta: item.cwd ?? "home scope",
          status: item.itemType,
          badges: item.details ? ["details"] : ["config"],
        }))}
      />
      <SettingsDataList
        title="Import history"
        emptyLabel="尚未返回导入历史。"
        items={histories.map((history) => ({
          id: history.importId,
          label: history.importId,
          meta: `${history.successes.length} success · ${history.failures.length} failure`,
          status: formatUnixMillis(history.completedAtMs),
          badges: ["externalAgentConfig"],
        }))}
      />
    </>
  );
}

function GitPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const [status, setStatus] = useState<string | null>(null);
  const diff = runtime.gitDiffToRemote;

  async function refreshDiff() {
    const cwd = selectWorkspacePath(runtime);
    if (!cwd) {
      setStatus("请选择工作区后再读取 Git diff");
      return;
    }
    setStatus("正在读取 Git diff...");
    try {
      const response = await runtime.readGitDiffToRemote({ cwd });
      setStatus(`${response.diff.split("\n").length} diff lines`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Git diff 读取失败");
    }
  }

  return (
    <>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Git diff</h2>
            <p>通过真实 <code>gitDiffToRemote</code> 读取当前工作区相对 remote 的 diff。</p>
          </div>
          <button type="button" disabled={!selectWorkspacePath(runtime)} onClick={() => void refreshDiff()}>刷新</button>
        </header>
        {status ? <p className="integration-note">{status}</p> : null}
        <div className="settings-metric-row">
          <div>
            <span>SHA</span>
            <strong>{diff?.sha ?? "未返回"}</strong>
          </div>
          <div>
            <span>Diff lines</span>
            <strong>{diff ? formatNumber(diff.diff.split("\n").length) : "--"}</strong>
          </div>
        </div>
        {diff?.diff ? <pre className="settings-code-block">{diff.diff.slice(0, 8000)}</pre> : null}
      </section>
    </>
  );
}

function ControlSurfacePanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const requirements = runtime.configRequirements?.requirements;
  return (
    <>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Browser / computer control</h2>
            <p>从真实 config requirements、权限 profile、MCP 和 app 列表展示可用控制面。</p>
          </div>
          <button type="button" onClick={() => void runtime.refreshCapabilityState()}>刷新</button>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>Computer use</span>
            <strong>{formatBoolean(requirements?.computerUse?.allowLockedComputerUse)}</strong>
          </div>
          <div>
            <span>Remote control</span>
            <strong>{formatBoolean(requirements?.allowRemoteControl)}</strong>
          </div>
          <div>
            <span>Apps</span>
            <strong>{runtime.apps?.data.length ?? 0}</strong>
          </div>
          <div>
            <span>MCP tools</span>
            <strong>{runtime.mcpServers?.data.reduce((total, server) => total + Object.keys(server.tools).length, 0) ?? 0}</strong>
          </div>
        </div>
      </section>
      <SettingsDataList
        title="Apps"
        emptyLabel="app/list 未返回可控应用。"
        items={(runtime.apps?.data ?? []).map((app) => ({
          id: app.id,
          label: app.name,
          meta: app.description ?? app.id,
          status: app.isEnabled ? "enabled" : "disabled",
          badges: ["app/list"],
        }))}
      />
    </>
  );
}

function WorkspacePanel({
  onOpenWorkspace,
  runtime,
}: {
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  runtime: AppServerRuntimeController;
}) {
  const [path, setPath] = useState(selectWorkspacePath(runtime));
  const [entries, setEntries] = useState<Array<{ id: string; label: string; meta: string; status: string; badges: string[] }>>([]);
  const [recentWorkspaces, setRecentWorkspaces] = useState<string[]>(readRecentWorkspaces);
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => {
    setPath(selectWorkspacePath(runtime));
  }, [runtime.connection.workspaceRoot, runtime.hcodeSettings?.toolchainWorkspaceRoot, runtime.selectedThread?.cwd]);

  async function pickWorkspaceDirectory() {
    const workspacePath = await window.hcodeDesktop?.selectWorkspaceDirectory?.();
    if (!workspacePath) {
      return;
    }

    setRecentWorkspaces(readRecentWorkspaces());
    onOpenWorkspace(workspacePath, "projects");
  }

  async function readDirectory() {
    const target = path.trim();
    if (!target) {
      setStatus("请输入绝对路径");
      return;
    }

    setStatus("正在读取目录...");
    try {
      const response = await runtime.readFsDirectory({ path: target });
      setEntries(response.entries.map((entry) => ({
        id: `${target}:${entry.fileName}`,
        label: entry.fileName,
        meta: target,
        status: entry.isDirectory ? "directory" : entry.isFile ? "file" : "other",
        badges: ["fs/readDirectory"],
      })));
      setStatus(`${response.entries.length} entries`);
    } catch (error) {
      setEntries([]);
      setStatus(error instanceof Error ? error.message : "目录读取失败");
    }
  }

  return (
    <>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Workspace files</h2>
            <p>浏览当前真实工作区文件，并切换桌面客户端正在作用的项目目录。</p>
          </div>
          <div className="settings-button-row">
            <button type="button" onClick={() => void readDirectory()}>读取</button>
            <button type="button" onClick={() => void pickWorkspaceDirectory()}>切换工作区</button>
          </div>
        </header>
        <div className="settings-inline-form single">
          <label>
            <span>Path</span>
            <input value={path} onChange={(event) => setPath(event.target.value)} />
          </label>
        </div>
        {status ? <p className="integration-note">{status}</p> : null}
      </section>
      <SettingsDataList
        title="Directory entries"
        emptyLabel="尚未读取目录。"
        items={entries}
      />
      <SettingsDataList
        title="Thread workspaces"
        emptyLabel="thread/list 未返回工作区。"
        items={(runtime.threadList?.data ?? []).map((thread) => ({
          id: thread.id,
          label: thread.name ?? thread.preview ?? thread.id,
          meta: thread.cwd,
          status: thread.status.type,
          details: [
            `source: ${String(thread.source?.type ?? thread.source ?? "unknown")}`,
            `threadSource: ${thread.threadSource ?? "--"}`,
            `branch: ${thread.gitInfo?.branch ?? "--"}`,
            `path: ${thread.path ?? "--"}`,
          ],
          badges: [thread.modelProvider, "thread"],
        }))}
      />
      <SettingsDataList
        title="Recent workspaces"
        emptyLabel="当前没有最近工作区记录。"
        items={recentWorkspaces.map((workspace) => ({
          id: workspace,
          label: workspace,
          meta: "desktop recent workspace",
          status: selectWorkspacePath(runtime) === workspace ? "current" : "recent",
          badges: ["workspace"],
        }))}
      />
      {recentWorkspaces.length ? (
        <section className="settings-field-group">
          <h2>Workspace actions</h2>
          <div className="settings-data-list">
            {recentWorkspaces.map((workspace) => (
              <article className="settings-data-row" key={`${workspace}:action`}>
                <div>
                  <strong>{workspace}</strong>
                  <p>切换当前桌面工作区</p>
                </div>
                <button type="button" onClick={() => onOpenWorkspace(workspace, "projects")}>
                  打开
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

export function SettingsPage({
  onOpenWorkspace,
  page,
  runtime,
}: {
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  page: SettingsPageDefinition;
  runtime: AppServerRuntimeController;
}) {
  const layerNames = runtime.config?.layers?.map((layer) => layer.name).join(", ") ?? "未返回";
  const providerLabel = runtime.config?.config.model_provider ?? runtime.selectedThread?.modelProvider ?? "未配置";
  const activityStats = selectThreadActivityStats(runtime.selectedThread, runtime.pendingApprovals);
  const desktopRuntime = runtime.connection.desktopRuntime;
  const desktopVersion = desktopRuntime?.appVersion ?? "未返回";
  const desktopName = desktopRuntime?.appName ?? "HCode";
  const docsIndexPath = runtime.docsSummary ? "由 hcodeDocs/index/summary 当前索引提供" : "未返回";
  const content = (() => {
    if (page.id === "models") return <ModelProviderSettings runtime={runtime} />;
    if (page.id === "secrets") return <SecretsSettings runtime={runtime} />;
    if (page.id === "memory") return <MemoryKnowledgeSettings runtime={runtime} />;
    if (page.id === "mcp") return <McpSettings runtime={runtime} />;
    if (page.id === "plugins") return <PluginsSettings runtime={runtime} />;
    if (page.id === "skills") return <SkillsSettings runtime={runtime} />;
    if (page.id === "bots") return <BotSettings runtime={runtime} />;
    if (page.id === "permissions") {
      return (
        <div className="settings-form-surface">
          <PermissionsPanel runtime={runtime} />
          <ConfigWritePanel runtime={runtime} />
          <CapabilityRefreshPanel runtime={runtime} />
        </div>
      );
    }
    if (page.id === "hooks") {
      return (
        <div className="settings-form-surface">
          <HooksPanel runtime={runtime} />
          <CapabilityRefreshPanel runtime={runtime} />
        </div>
      );
    }
    if (page.id === "environment") {
      return (
        <div className="settings-form-surface">
          <EnvironmentPanel runtime={runtime} />
          <ConfigWritePanel runtime={runtime} />
          <CapabilityRefreshPanel runtime={runtime} />
        </div>
      );
    }
    if (page.id === "contextCost") {
      return (
        <div className="settings-form-surface">
          <UsageSettingsPanel runtime={runtime} />
          <SettingsFieldGroup
            title={page.label}
            fields={settingsDefaultFields[page.id]}
            values={{
              "上下文窗口": runtime.selectedThread ? `${runtime.selectedThread.usage.contextWindow} tokens` : "未选择线程",
              "输入 token": runtime.selectedThread ? String(runtime.selectedThread.usage.promptTokens) : "未选择线程",
              "输出 token": runtime.selectedThread ? String(runtime.selectedThread.usage.completionTokens) : "未选择线程",
              "缓存命中率": runtime.selectedThread ? `${selectCacheHitPercent(runtime.selectedThread)}%` : "未选择线程",
              "费用估算": runtime.selectedThread ? formatCost(runtime.selectedThread.usage.totalCostUsd) : "未选择线程",
              "费用明细": runtime.accountRateLimits?.rateLimits.limitName ?? runtime.accountRateLimits?.rateLimits.limitId ?? "未返回",
              "工具调用统计": `${activityStats.toolActivityCount} tool runs · ${activityStats.approvalCount} approvals · ${activityStats.traceCount} trace`,
              "统计来源": runtime.selectedThread ? "thread/tokenUsage + account/usage" : runtime.connection.status,
            }}
          />
        </div>
      );
    }
    if (page.id === "data") {
      return (
        <div className="settings-form-surface">
          <DataImportPanel runtime={runtime} />
          <CapabilityRefreshPanel runtime={runtime} />
        </div>
      );
    }
    if (page.id === "git") {
      return (
        <div className="settings-form-surface">
          <GitPanel runtime={runtime} />
          <SettingsFieldGroup
            title={page.label}
            fields={settingsDefaultFields[page.id]}
            values={{
              "当前 branch": runtime.selectedThread?.threadId ?? "未选择线程",
              Checkout: runtime.selectedThread?.cwd ?? "未返回",
              "变更检测": runtime.gitDiffToRemote ? `${runtime.gitDiffToRemote.diff.split("\n").length} diff lines` : "未返回",
              "默认 diff 行为": "gitDiffToRemote",
              "提交前 review": runtime.selectedThreadId ? "可用" : "未选择线程",
              "GitHub CLI 状态": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "gh")?.status ?? "未返回",
              "CI 状态展示": runtime.connection.status,
            }}
          />
        </div>
      );
    }
    if (page.id === "browser" || page.id === "computer") {
      return (
        <div className="settings-form-surface">
          <ControlSurfacePanel runtime={runtime} />
          <PermissionsPanel runtime={runtime} />
        </div>
      );
    }
    if (page.id === "worktrees") {
      return (
        <div className="settings-form-surface">
          <WorkspacePanel onOpenWorkspace={onOpenWorkspace} runtime={runtime} />
          <GitPanel runtime={runtime} />
        </div>
      );
    }
    if (page.id === "personalization") {
      return (
        <div className="settings-form-surface">
          <ExperimentalFeaturesPanel runtime={runtime} />
          <CapabilityRefreshPanel runtime={runtime} />
        </div>
      );
    }
    if (page.id === "general" || page.id === "appearance" || page.id === "keyboard" || page.id === "profile") {
      return <CorePreferencesSettingsPanel mode={page.id} runtime={runtime} />;
    }
    if (page.id === "archived") return <ArchiveSettingsPanel runtime={runtime} />;
    if (page.id === "licenses" || page.id === "telemetry") {
      return <LicenseTelemetrySettingsPanel mode={page.id} runtime={runtime} />;
    }
    if (page.id === "diagnostics") return <DiagnosticsSettingsPanel runtime={runtime} />;
    if (page.id === "openharmonyDocs") return <DocsSettingsPanel runtime={runtime} />;
    if (page.id === "harmony") return <HarmonySettingsPanel runtime={runtime} />;
    if (page.id === "migration") return <MigrationSettingsPanel runtime={runtime} />;
    if (page.id === "appgallery") return <AppGallerySettingsPanel runtime={runtime} />;
    if (page.id === "updates" || page.id === "version") {
      return <VersionSettingsPanel mode={page.id} runtime={runtime} />;
    }
    return (
      <div className="settings-form-surface">
        <SettingsFieldGroup
          title={page.label}
          fields={settingsDefaultFields[page.id]}
          values={{
            "App-server 版本": runtime.connection.userAgent ?? "未连接",
            "当前 branch": runtime.selectedThread?.threadId ?? "未选择线程",
            "Auth 状态": authStatusLabel(runtime),
            "客户端版本": desktopVersion,
            "审查视图": runtime.selectedThread?.status ?? "idle",
            "智能体运行时版本": runtime.connection.userAgent ?? "未连接",
            "Default Shell": runtime.connection.platformOs ?? "未返回",
            "HCode 组件版本": providerLabel,
            "PATH 检测": runtime.hcodeSettings?.toolchainSummary ?? runtime.connection.status,
            "Permission profiles": String(runtime.config?.config.approval_policy ?? "未配置"),
            "Source commit": runtime.docsSummary?.sourceCommit ?? runtime.errors["hcodeDocs/index/summary"] ?? "未返回",
            "工具版本": runtime.hcodeSettings?.toolchainReports.map((report) => `${report.tool}:${report.status}`).join(", ") ?? runtime.connection.userAgent ?? "未连接",
            "用户配置目录": runtime.connection.codexHome ?? "未连接",
            "工作模式": runtime.config?.config.model ?? providerLabel,
            "默认权限": String(runtime.config?.config.approval_policy ?? "未配置"),
            "本地配置目录": runtime.connection.codexHome ?? "未连接",
            "本地环境": runtime.connection.platformOs ?? "未连接",
            "模型与 Provider": providerLabel,
            "上下文窗口": runtime.selectedThread ? `${runtime.selectedThread.usage.contextWindow} tokens` : "未选择线程",
            "输入 token": runtime.selectedThread ? String(runtime.selectedThread.usage.promptTokens) : "未选择线程",
            "输出 token": runtime.selectedThread ? String(runtime.selectedThread.usage.completionTokens) : "未选择线程",
            "缓存命中率": runtime.selectedThread ? `${selectCacheHitPercent(runtime.selectedThread)}%` : "未选择线程",
            "费用估算": runtime.selectedThread ? formatCost(runtime.selectedThread.usage.totalCostUsd) : "未选择线程",
            "费用明细": runtime.selectedThread?.usage.totalCostUsd ? "来自 app-server usage" : "app-server 未返回费用",
            "工具调用统计": `${activityStats.toolActivityCount} tool runs · ${activityStats.approvalCount} approvals · ${activityStats.traceCount} trace`,
            "统计来源": runtime.selectedThread ? "真实 thread usage" : runtime.connection.status,
            "生效来源": layerNames,
            "索引路径": docsIndexPath,
            "系统环境": runtime.connection.status,
            "hvigor / hvigorw 路径": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "hvigor")?.detected?.resolvedPath ?? "未检测到",
            "ohpm 路径": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "ohpm")?.detected?.resolvedPath ?? "未检测到",
            "hdc 路径": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "hdc")?.detected?.resolvedPath ?? "未检测到",
            "hilog 路径": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "hilog")?.detected?.resolvedPath ?? "未检测到",
            "配置冲突": Object.keys(runtime.errors).length > 0 ? Object.keys(runtime.errors).join(", ") : "无",
            "重新同步": runtime.docsSummary ? "可用" : "索引未就绪",
            "远程环境": runtime.selectedThread?.cwd ?? "未选择线程",
            "当前版本": desktopVersion,
            "产品名称": desktopName,
          }}
        />
        {configWritePages.has(page.id) ? <ConfigWritePanel runtime={runtime} /> : null}
      </div>
    );
  })();

  return (
    <article className="settings-page">
      <header>
        <h1>{page.label}</h1>
        <p>{page.description}</p>
      </header>
      {content}
    </article>
  );
}
