import { useMemo, useState } from "react";
import { AlertTriangle, Boxes, CheckCircle2, ClipboardList, FileDown, FolderOpen, Info, Package, RefreshCw, RotateCcw, Search, Server, ShieldCheck, Stethoscope, Wrench } from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SegmentedControl } from "../../../ui/select";
import { InlineConfirmButton } from "../components/InlineConfirmButton";
import { useSettingsWorkbench } from "../SettingsWorkbench";
import { useSettingsMutation } from "../useSettingsMutation";
import { redactExportPayload } from "./dataExportRedaction";
import { desktopRuntimeMode } from "./productSettingsShared";
import { filterProductInventory, inventorySummary, runtimeIntegrityLabel, type ProductComponentInventoryItem, type ProductComponentKind } from "./productInfoModel";
import "../settingsProductInfoWorkbench.css";

type InventoryFilter = ProductComponentKind | "all";

type IntegrityResult = {
  valid: boolean;
  issues: string[];
  sha256: string | null;
  expectedSha256?: string | null;
};

export function LicenseInventorySettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<InventoryFilter>("all");
  const mutation = useSettingsMutation();
  const inventory = useMemo<ProductComponentInventoryItem[]>(() => {
    const plugins = (runtime.plugins?.marketplaces ?? []).flatMap((marketplace) => marketplace.plugins.map((plugin) => ({
      id: `plugin:${marketplace.name}:${plugin.id}`,
      kind: "plugin" as const,
      name: plugin.interface?.displayName ?? plugin.name,
      version: plugin.localVersion ?? plugin.version ?? "未返回",
      source: `${marketplace.interface?.displayName ?? marketplace.name} · ${plugin.source.type}`,
      status: plugin.installed ? (plugin.enabled ? "已启用" : "已安装") : "未安装",
      licenseStatus: "missing" as const,
    })));
    const apps = (runtime.apps?.data ?? []).map((app) => ({
      id: `app:${app.id}`,
      kind: "app" as const,
      name: app.name,
      version: app.appMetadata?.version ?? "未返回",
      source: app.distributionChannel ?? app.id,
      status: app.isEnabled ? "已启用" : app.isAccessible ? "可访问" : "已停用",
      licenseStatus: "missing" as const,
    }));
    const mcp = (runtime.mcpServers?.data ?? []).map((server) => ({
      id: `mcp:${server.name}`,
      kind: "mcp" as const,
      name: server.serverInfo?.title ?? server.serverInfo?.name ?? server.name,
      version: server.serverInfo?.version ?? "未返回",
      source: server.serverInfo?.websiteUrl ?? "Runtime MCP",
      status: `${Object.keys(server.tools).length} tools · ${server.authStatus}`,
      licenseStatus: "not-applicable" as const,
    }));
    const desktop = runtime.connection.desktopRuntime;
    const packagedRuntime: ProductComponentInventoryItem[] = desktop?.runtimeManifest ? [{
      id: "runtime:desktop",
      kind: "runtime",
      name: `HCode Runtime ${desktop.runtimeManifest.profile}`,
      version: desktop.appVersion,
      source: `${desktop.runtimeManifest.platform}/${desktop.runtimeManifest.arch}`,
      status: desktop.runtimeExists ? "已打包" : "文件缺失",
      licenseStatus: "missing",
    }] : [];
    return [...plugins, ...apps, ...mcp, ...packagedRuntime];
  }, [runtime.apps, runtime.connection.desktopRuntime, runtime.mcpServers, runtime.plugins]);
  const summary = useMemo(() => inventorySummary(inventory), [inventory]);
  const visible = useMemo(() => filterProductInventory(inventory, query, filter), [filter, inventory, query]);

  async function exportInventory() {
    await mutation.mutate(async () => {
      const result = await window.hcodeDesktop?.exportDataBundle?.({
        filename: `hcode-third-party-inventory-${new Date().toISOString().slice(0, 10)}.json`,
        payload: redactExportPayload({
          generatedAt: new Date().toISOString(),
          desktopVersion: runtime.connection.desktopRuntime?.appVersion ?? null,
          appServer: runtime.connection.userAgent,
          components: inventory,
          notice: "许可证正文未由当前 Runtime 提供；missing 表示需要分发清单补充。",
        }),
      });
      if (!result) throw new Error("桌面壳未提供清单导出能力");
      return result;
    }, { success: (result) => result.exported ? `组件清单已导出到 ${result.path}` : (result.reason ?? "已取消导出"), reload: false });
  }

  return <div className="settings-form-surface settings-license-workbench">
    <section className="settings-license-overview">
      <div><span className="settings-license-overview-icon"><ClipboardList size={22} /></span><div><h2>许可证与第三方组件</h2><p>汇总插件、Apps、MCP 和打包 Runtime 的真实版本与来源，供发布审查和合规盘点使用。</p></div></div>
      <button type="button" disabled={mutation.busy} onClick={() => void exportInventory()}><FileDown size={14} />导出组件清单</button>
    </section>

    <section className="settings-license-metrics">
      <div><span>组件总数</span><strong>{summary.total}</strong></div>
      <div><span>插件</span><strong>{summary.plugins}</strong></div>
      <div><span>Apps / MCP</span><strong>{summary.apps + summary.mcp}</strong></div>
      <div><span>缺少许可证正文</span><strong>{summary.missingLicenses}</strong></div>
    </section>

    {mutation.error ? <p className="settings-license-feedback is-error"><AlertTriangle size={15} />{mutation.error}</p> : null}
    {mutation.success ? <p className="settings-license-feedback"><CheckCircle2 size={15} />{mutation.success}</p> : null}

    <section className="settings-license-boundary">
      <AlertTriangle size={18} /><div><strong>当前 Runtime 没有提供许可证正文或 SPDX 清单 RPC</strong><p>本页可以准确列出组件、版本和来源，但不会把“未返回”伪装成某种许可证。正式分发前仍需由构建产物提供 NOTICE、LICENSE 或 SPDX 清单。</p></div>
    </section>

    <section className="settings-license-inventory">
      <header><div><h2>组件清单</h2><p>按名称、版本、来源或组件类型筛选当前运行表面。</p></div><div><label><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索组件或来源" /></label><SegmentedControl size="sm" value={filter} onChange={setFilter} options={[{ value: "all", label: "全部" }, { value: "plugin", label: "插件" }, { value: "app", label: "Apps" }, { value: "mcp", label: "MCP" }, { value: "runtime", label: "Runtime" }]} /></div></header>
      <div>{visible.length ? visible.map((item) => <article key={item.id}>
        <span className="settings-license-item-icon">{item.kind === "plugin" ? <Package size={17} /> : item.kind === "app" ? <Boxes size={17} /> : item.kind === "mcp" ? <Server size={17} /> : <Wrench size={17} />}</span>
        <div><strong>{item.name}</strong><p>{item.source}</p><span className="settings-license-tags"><span>{item.kind}</span><span>{item.version}</span><span>{item.status}</span></span></div>
        <em className={item.licenseStatus === "missing" ? "is-missing" : ""}>{item.licenseStatus === "missing" ? "许可证待补充" : "由运行协议管理"}</em>
      </article>) : <div className="settings-license-empty"><ClipboardList size={28} /><strong>没有匹配的组件</strong><p>清除搜索条件或切换组件分类。</p></div>}</div>
    </section>

    <section className="settings-license-checklist">
      <header><div><h2>发布合规检查</h2><p>这些条目反映当前仓库和 Runtime 能确认的边界。</p></div><ShieldCheck size={18} /></header>
      <div><article className="is-ready"><span><CheckCircle2 size={16} /></span><div><strong>组件版本与来源</strong><p>已从插件、Apps、MCP 和 Runtime 状态中汇总。</p></div></article><article className="is-warning"><span><AlertTriangle size={16} /></span><div><strong>许可证正文</strong><p>缺少专用清单 RPC，需要由桌面打包流程补充。</p></div></article><article className="is-warning"><span><AlertTriangle size={16} /></span><div><strong>NOTICE / SPDX 导出</strong><p>当前只能导出组件盘点 JSON，尚不能生成法律文本。</p></div></article></div>
    </section>
  </div>;
}

export function VersionDiagnosticsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const { advancedMode } = useSettingsWorkbench();
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  const [integrity, setIntegrity] = useState<IntegrityResult | null>(null);
  const [snapshot, setSnapshot] = useState<Record<string, unknown> | null>(null);
  const desktop = runtime.connection.desktopRuntime;
  const integrityStatus = runtimeIntegrityLabel(integrity?.valid ?? null, Boolean(desktop?.runtimeExists));
  const pluginCount = runtime.plugins?.marketplaces.reduce((total, marketplace) => total + marketplace.plugins.length, 0) ?? 0;
  const skillCount = runtime.skills?.data.reduce((total, entry) => total + entry.skills.length, 0) ?? 0;
  const providerCount = runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0;
  const mcpCount = runtime.mcpServers?.data.length ?? 0;

  async function verifyIntegrity() {
    await mutation.mutate(async () => {
      if (!desktop?.runtimeManifest) throw new Error("Runtime manifest 未返回");
      const result = await window.hcodeDesktop?.verifyRuntimeIntegrity?.({
        runtimePath: desktop.expectedRuntimePath,
        manifestPath: desktop.runtimeManifestPath,
        platform: desktop.runtimeManifest.platform,
        arch: desktop.runtimeManifest.arch,
      });
      if (!result) throw new Error("桌面壳未提供 Runtime 完整性校验能力");
      setIntegrity(result);
      return result;
    }, { success: (result) => result.valid ? "Runtime 完整性校验通过" : `完整性校验失败：${result.issues.length} 个问题`, reload: false });
  }

  async function readSnapshot() {
    await mutation.mutate(async () => {
      const result = await window.hcodeDesktop?.getDiagnosticSnapshot?.();
      if (!result) throw new Error("桌面壳未提供诊断快照能力");
      const redacted = redactExportPayload(result);
      if (!redacted || typeof redacted !== "object" || Array.isArray(redacted)) throw new Error("诊断快照格式无效");
      setSnapshot(redacted as Record<string, unknown>);
      return redacted;
    }, { success: "脱敏诊断快照已刷新", reload: false });
  }

  async function exportDiagnostics() {
    await mutation.mutate(async () => {
      const result = await window.hcodeDesktop?.exportDiagnostics?.();
      if (!result) throw new Error("桌面壳未提供诊断导出能力");
      return result;
    }, { success: (result) => result.exported ? `诊断包已导出到 ${result.path}` : (result.reason ?? "已取消导出"), reload: false });
  }

  async function restartRuntime() {
    await mutation.mutate(async () => {
      const result = await window.hcodeDesktop?.restartRuntime?.();
      if (!result) throw new Error("桌面壳未提供 Runtime 重启能力");
      if (!result.restarted) throw new Error("Runtime 未能重启");
      return result;
    }, { success: "Runtime 已重启，正在重新连接", reload: false });
  }

  async function openLogs() {
    await mutation.mutate(async () => {
      if (!desktop?.logsPath) throw new Error("日志目录未返回");
      const result = await window.hcodeDesktop?.openPath?.(desktop.logsPath);
      if (!result) throw new Error("桌面壳未提供打开路径能力");
      if (result.error) throw new Error(result.error);
    }, { success: "已打开日志目录", reload: false });
  }

  return <div className="settings-form-surface settings-version-workbench">
    <section className="settings-version-overview">
      <div><span className="settings-version-overview-icon"><Info size={22} /></span><div><h2>版本与运行诊断</h2><p>核对桌面壳、app-server、打包 Runtime 和核心能力版本，并执行完整性校验与诊断导出。</p></div></div>
      <div><span className={`is-${integrityStatus.state}`}>{integrityStatus.label}</span><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void runtime.refreshCapabilityState()}><RefreshCw size={14} />刷新状态</button></div>
    </section>

    <section className="settings-version-metrics">
      <div><span>客户端版本</span><strong>{desktop?.appVersion ?? "未返回"}</strong></div>
      <div><span>连接状态</span><strong>{runtime.connection.status}</strong></div>
      <div><span>Provider / MCP</span><strong>{providerCount}/{mcpCount}</strong></div>
      <div><span>Plugins / Skills</span><strong>{pluginCount}/{skillCount}</strong></div>
    </section>

    {mutation.error ? <p className="settings-version-feedback is-error"><AlertTriangle size={15} />{mutation.error}</p> : null}
    {mutation.success ? <p className="settings-version-feedback"><CheckCircle2 size={15} />{mutation.success}</p> : null}

    <section className="settings-version-build">
      <header><div><h2>桌面构建</h2><p>信息来自 Electron 桌面桥接与 app-server 握手。</p></div><Wrench size={18} /></header>
      {desktop ? <dl><div><dt>应用</dt><dd>{desktop.appName} · {desktop.appVersion}</dd></div><div><dt>App ID</dt><dd><code>{desktop.appId}</code></dd></div><div><dt>运行模式</dt><dd>{desktopRuntimeMode(runtime)}</dd></div><div><dt>平台</dt><dd>{desktop.platform} · {runtime.connection.platformOs ?? "OS 未返回"}</dd></div><div><dt>Renderer</dt><dd>{desktop.rendererMode}</dd></div><div><dt>协议</dt><dd>{desktop.protocol} · {desktop.protocolRegistered ? "已注册" : "未注册"}</dd></div><div><dt>App-server</dt><dd>{runtime.connection.userAgent ?? "未返回"}</dd></div>{advancedMode ? <div><dt>WebSocket</dt><dd><code>{desktop.appServerWsUrl}</code></dd></div> : null}</dl> : <div className="settings-version-empty"><Info size={28} /><strong>未检测到桌面 Runtime</strong><p>当前可能运行在纯浏览器模式，无法读取桌面构建信息。</p></div>}
    </section>

    <section className="settings-version-runtime">
      <header><div><h2>Runtime 完整性</h2><p>校验目标平台二进制、manifest 和 SHA-256，不通过时不应继续发布。</p></div><button type="button" disabled={mutation.busy || !desktop?.runtimeManifest} onClick={() => void verifyIntegrity()}><ShieldCheck size={14} />校验 Runtime</button></header>
      {desktop ? <div className="settings-version-runtime-grid"><article><span>Runtime 文件</span><strong>{desktop.runtimeExists ? "存在" : "缺失"}</strong>{advancedMode ? <code>{desktop.expectedRuntimePath}</code> : null}</article><article><span>Manifest</span><strong>{desktop.runtimeManifest ? `${desktop.runtimeManifest.profile} · ${desktop.runtimeManifest.platform}/${desktop.runtimeManifest.arch}` : "未读取"}</strong>{advancedMode ? <code>{desktop.runtimeManifestPath}</code> : null}</article><article className={`is-${integrityStatus.state}`}><span>校验状态</span><strong>{integrityStatus.label}</strong>{advancedMode ? <code>{integrity?.sha256 ?? "尚未生成 SHA-256"}</code> : null}</article></div> : null}
      {integrity?.issues.length ? <div className="settings-version-issues">{integrity.issues.map((issue) => <p key={issue}><AlertTriangle size={14} />{issue}</p>)}</div> : null}
    </section>

    <section className="settings-version-actions">
      <header><div><h2>诊断与恢复</h2><p>这些操作全部通过桌面桥接执行，并返回真实结果。高级模式可读取脱敏诊断快照。</p></div><Stethoscope size={18} /></header>
      <div>{advancedMode ? <button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void readSnapshot()}><Stethoscope size={14} />读取脱敏快照</button> : null}<button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void exportDiagnostics()}><FileDown size={14} />导出诊断包</button><button type="button" className="settings-secondary-action" disabled={mutation.busy || !desktop?.logsPath} onClick={() => void openLogs()}><FolderOpen size={14} />打开日志目录</button><InlineConfirmButton className="settings-danger-button" disabled={mutation.busy} confirmLabel="确认重启 Runtime" onConfirm={restartRuntime}><RotateCcw size={14} />重启 Runtime</InlineConfirmButton></div>
      {advancedMode ? (snapshot ? <pre>{JSON.stringify(snapshot, null, 2).slice(0, 12000)}</pre> : <div className="settings-version-empty"><Stethoscope size={28} /><strong>尚未读取诊断快照</strong><p>快照会先经过敏感键和敏感文本脱敏，再显示桌面桥接返回的环境与恢复状态。</p></div>) : <div className="settings-version-empty"><ShieldCheck size={28} /><strong>诊断快照仅在高级模式显示</strong><p>普通模式仍可导出支持包、打开日志目录和重启 Runtime。</p></div>}
    </section>

    <section className="settings-version-surface">
      <header><div><h2>已加载能力表面</h2><p>用于核对不同版本之间的能力数量变化。</p></div></header>
      <div><article><span><Boxes size={17} /></span><div><strong>Provider</strong><p>{providerCount} 个模型服务商配置</p></div></article><article><span><Server size={17} /></span><div><strong>MCP</strong><p>{mcpCount} 个服务器状态</p></div></article><article><span><Package size={17} /></span><div><strong>Plugins</strong><p>{pluginCount} 个插件条目</p></div></article><article><span><Wrench size={17} /></span><div><strong>Skills</strong><p>{skillCount} 个技能条目</p></div></article></div>
    </section>
  </div>;
}
