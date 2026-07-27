import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Download,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { PluginDetail } from "../../../generated/app-server/v2/PluginDetail";
import type { PluginSource } from "../../../generated/app-server/v2/PluginSource";
import type { PluginSummary } from "../../../generated/app-server/v2/PluginSummary";
import { InlineConfirmButton } from "../components/InlineConfirmButton";
import {
  filterPluginEntries,
  pluginAuthPolicyLabel,
  pluginCanInstall,
  pluginDescription,
  pluginDisplayName,
  pluginHasUpdate,
  pluginInstallPolicyLabel,
  pluginPermissionPreview,
  type PluginWorkbenchEntry,
  type PluginWorkbenchFilter,
} from "./pluginSettingsModel";
import "../settingsPluginWorkbench.css";

function pluginSourceLabel(source: PluginSource) {
  if (source.type === "local") return source.path;
  if (source.type === "git") return `${source.url}${source.refName ? `#${source.refName}` : ""}`;
  if (source.type === "npm") return `${source.package}${source.version ? `@${source.version}` : ""}`;
  return "远程 Marketplace";
}

function pluginVersion(plugin: PluginSummary) {
  if (pluginHasUpdate(plugin)) return `${plugin.localVersion} → ${plugin.version}`;
  return plugin.localVersion ?? plugin.version ?? "未返回版本";
}

const filterLabels: Record<PluginWorkbenchFilter, string> = {
  installed: "已安装",
  updates: "可更新",
  recommended: "推荐",
  marketplace: "Marketplace",
};

export function PluginsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const marketplaces = runtime.plugins?.marketplaces ?? [];
  const entries = useMemo<PluginWorkbenchEntry[]>(() => marketplaces.flatMap((marketplace) =>
    marketplace.plugins.map((plugin) => ({ marketplaceName: marketplace.name, marketplacePath: marketplace.path, plugin })),
  ), [marketplaces]);
  const featuredIds = useMemo(() => new Set(runtime.plugins?.featuredPluginIds ?? []), [runtime.plugins?.featuredPluginIds]);
  const [filter, setFilter] = useState<PluginWorkbenchFilter>("installed");
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [pluginDetail, setPluginDetail] = useState<PluginDetail | null>(null);
  const [pendingInstall, setPendingInstall] = useState<PluginWorkbenchEntry | null>(null);
  const [marketplaceSource, setMarketplaceSource] = useState("");
  const [marketplaceRef, setMarketplaceRef] = useState("");
  const [operationState, setOperationState] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const visibleEntries = useMemo(
    () => filterPluginEntries(entries, filter, query, featuredIds),
    [entries, featuredIds, filter, query],
  );
  const selectedEntry = entries.find((entry) => `${entry.marketplaceName}:${entry.plugin.id}` === selectedKey) ?? null;
  const installedCount = entries.filter(({ plugin }) => plugin.installed).length;
  const updatesCount = entries.filter(({ plugin }) => pluginHasUpdate(plugin)).length;
  const enabledCount = entries.filter(({ plugin }) => plugin.enabled).length;

  async function refresh() {
    setOperationState("正在刷新插件状态…");
    try {
      await runtime.refreshCapabilityState();
      setOperationState("插件状态已刷新");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "刷新插件状态失败");
    }
  }

  async function addMarketplace() {
    const source = marketplaceSource.trim();
    if (!source) return setOperationState("请输入 Marketplace 地址、Git URL 或本地路径");
    setBusyKey("marketplace:add");
    try {
      const response = await runtime.addMarketplace({ refName: marketplaceRef.trim() || null, source, sparsePaths: null });
      await runtime.refreshCapabilityState();
      setMarketplaceSource("");
      setMarketplaceRef("");
      setOperationState(`Marketplace ${response.alreadyAdded ? "已存在" : "已添加"}：${response.marketplaceName}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "添加 Marketplace 失败");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeMarketplace(marketplaceName: string) {
    setBusyKey(`marketplace:${marketplaceName}`);
    try {
      const response = await runtime.removeMarketplace({ marketplaceName });
      await runtime.refreshCapabilityState();
      setOperationState(`已移除 ${response.marketplaceName}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "移除 Marketplace 失败");
    } finally {
      setBusyKey(null);
    }
  }

  async function upgradeMarketplace(marketplaceName: string | null) {
    const key = marketplaceName ? `marketplace:${marketplaceName}` : "marketplace:all";
    setBusyKey(key);
    try {
      const response = await runtime.upgradeMarketplace({ marketplaceName });
      await runtime.refreshCapabilityState();
      setOperationState(`升级完成：${response.upgradedRoots.length} 个来源，${response.errors.length} 个错误`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "升级 Marketplace 失败");
    } finally {
      setBusyKey(null);
    }
  }

  async function selectPlugin(entry: PluginWorkbenchEntry) {
    const key = `${entry.marketplaceName}:${entry.plugin.id}`;
    setSelectedKey(key);
    setPluginDetail(null);
    setBusyKey(`detail:${key}`);
    try {
      const response = await runtime.readPlugin({
        marketplacePath: entry.marketplacePath,
        pluginName: entry.plugin.name,
        remoteMarketplaceName: entry.marketplacePath ? null : entry.marketplaceName,
      });
      setPluginDetail(response.plugin);
      setOperationState(null);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "读取插件详情失败");
    } finally {
      setBusyKey(null);
    }
  }

  function requestInstall(entry: PluginWorkbenchEntry) {
    if (!pluginCanInstall(entry.plugin)) {
      setOperationState(`${pluginDisplayName(entry.plugin)} 无法安装：${pluginInstallPolicyLabel(entry.plugin)}`);
      return;
    }
    setPendingInstall(entry);
  }

  async function installPlugin(entry: PluginWorkbenchEntry) {
    if (!pluginCanInstall(entry.plugin)) {
      setPendingInstall(null);
      setOperationState(`${pluginDisplayName(entry.plugin)} 无法安装：${pluginInstallPolicyLabel(entry.plugin)}`);
      return;
    }
    const key = `plugin:${entry.plugin.id}`;
    setBusyKey(key);
    try {
      const response = await runtime.installPlugin({
        marketplacePath: entry.marketplacePath,
        pluginName: entry.plugin.name,
        remoteMarketplaceName: entry.marketplacePath ? null : entry.marketplaceName,
      });
      await runtime.refreshCapabilityState();
      setPendingInstall(null);
      setOperationState(response.appsNeedingAuth.length
        ? `插件已安装，仍有 ${response.appsNeedingAuth.length} 个应用需要认证`
        : `插件 ${pluginDisplayName(entry.plugin)} 已安装`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "安装插件失败");
    } finally {
      setBusyKey(null);
    }
  }

  async function uninstallPlugin(plugin: PluginSummary) {
    setBusyKey(`plugin:${plugin.id}`);
    try {
      await runtime.uninstallPlugin({ pluginId: plugin.id });
      await runtime.refreshCapabilityState();
      if (selectedEntry?.plugin.id === plugin.id) {
        setSelectedKey(null);
        setPluginDetail(null);
      }
      setOperationState(`插件 ${pluginDisplayName(plugin)} 已卸载`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "卸载插件失败");
    } finally {
      setBusyKey(null);
    }
  }

  const permissionPreview = pendingInstall ? pluginPermissionPreview(
    pluginDetail?.summary.id === pendingInstall.plugin.id ? pluginDetail : null,
    pendingInstall.plugin,
  ) : null;

  return (
    <div className="settings-form-surface settings-plugin-workbench" data-setting-id="plugins.catalog" tabIndex={-1}>
      <section className="settings-plugin-overview">
        <div>
          <span className="settings-plugin-overview-icon"><Package size={22} /></span>
          <div><h2>插件与扩展</h2><p>安装并管理为 HCode 提供 Skills、Hooks、MCP 和应用连接的扩展。</p></div>
        </div>
        <button type="button" className="settings-secondary-action" disabled={busyKey !== null} onClick={() => void refresh()}><RefreshCw size={15} />刷新状态</button>
      </section>

      <section className="settings-plugin-metrics" aria-label="插件状态摘要">
        <div><span>已安装</span><strong>{installedCount}</strong></div>
        <div><span>已启用</span><strong>{enabledCount}</strong></div>
        <div><span>可更新</span><strong>{updatesCount}</strong></div>
        <div><span>插件来源</span><strong>{marketplaces.length}</strong></div>
      </section>

      <section className="settings-plugin-catalog">
        <header className="settings-plugin-catalog-toolbar">
          <div className="settings-plugin-tabs" role="tablist" aria-label="插件分类">
            {(Object.keys(filterLabels) as PluginWorkbenchFilter[]).map((item) => (
              <button key={item} type="button" role="tab" aria-selected={filter === item} className={filter === item ? "is-active" : ""} onClick={() => setFilter(item)}>
                {filterLabels[item]}{item === "updates" && updatesCount ? <span>{updatesCount}</span> : null}
              </button>
            ))}
          </div>
          <label className="settings-plugin-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索插件、能力或来源" /></label>
        </header>

        <div className="settings-plugin-layout">
          <div className="settings-plugin-list" role="list">
            {visibleEntries.length ? visibleEntries.map((entry) => {
              const key = `${entry.marketplaceName}:${entry.plugin.id}`;
              const selected = key === selectedKey;
              const canInstall = pluginCanInstall(entry.plugin);
              return (
                <button key={key} type="button" role="listitem" className={`settings-plugin-card${selected ? " is-selected" : ""}`} onClick={() => void selectPlugin(entry)}>
                  <span className="settings-plugin-card-icon"><Package size={18} /></span>
                  <span className="settings-plugin-card-copy">
                    <span><strong>{pluginDisplayName(entry.plugin)}</strong>{featuredIds.has(entry.plugin.id) ? <em>推荐</em> : null}</span>
                    <small>{pluginDescription(entry.plugin)}</small>
                    <span className="settings-plugin-card-meta"><span>{entry.marketplaceName}</span><span>{pluginVersion(entry.plugin)}</span><span>{entry.plugin.installed ? (entry.plugin.enabled ? "已启用" : "已安装") : pluginInstallPolicyLabel(entry.plugin)}</span></span>
                  </span>
                  {pluginHasUpdate(entry.plugin) ? <ArrowUpCircle size={17} className="settings-plugin-update-icon" /> : entry.plugin.installed ? <CheckCircle2 size={17} /> : canInstall ? <Download size={17} /> : <AlertTriangle size={17} />}
                </button>
              );
            }) : <div className="settings-plugin-empty"><Store size={28} /><strong>没有匹配的插件</strong><p>切换分类、清除搜索，或添加新的 Marketplace 来源。</p></div>}
          </div>

          <aside className="settings-plugin-detail" aria-label="插件详情">
            {selectedEntry ? (
              <>
                <header><div><span>{selectedEntry.marketplaceName}</span><h3>{pluginDisplayName(selectedEntry.plugin)}</h3><p>{pluginDescription(selectedEntry.plugin)}</p></div><button type="button" aria-label="关闭插件详情" onClick={() => { setSelectedKey(null); setPluginDetail(null); }}><X size={16} /></button></header>
                <dl>
                  <div><dt>版本</dt><dd>{pluginVersion(selectedEntry.plugin)}</dd></div>
                  <div><dt>来源</dt><dd>{pluginSourceLabel(selectedEntry.plugin.source)}</dd></div>
                  <div><dt>安装策略</dt><dd>{pluginInstallPolicyLabel(selectedEntry.plugin)}</dd></div>
                  <div><dt>认证策略</dt><dd>{pluginAuthPolicyLabel(selectedEntry.plugin.authPolicy)}</dd></div>
                </dl>
                <div className="settings-plugin-capabilities">
                  {(selectedEntry.plugin.interface?.capabilities ?? []).map((capability) => <span key={capability}>{capability}</span>)}
                  {pluginDetail ? <><span>{pluginDetail.skills.length} Skills</span><span>{pluginDetail.hooks.length} Hooks</span><span>{pluginDetail.mcpServers.length} MCP</span><span>{pluginDetail.apps.length} Apps</span></> : null}
                </div>
                {busyKey === `detail:${selectedKey}` ? <p className="settings-plugin-loading">正在读取完整清单…</p> : null}
                {!pluginCanInstall(selectedEntry.plugin) ? <p className="settings-plugin-install-warning"><AlertTriangle size={15} />{pluginInstallPolicyLabel(selectedEntry.plugin)}，当前不能安装、更新或重新安装。</p> : null}
                <div className="settings-plugin-detail-actions">
                  {selectedEntry.plugin.installed
                    ? <InlineConfirmButton label={pluginHasUpdate(selectedEntry.plugin) ? "更新" : "重新安装"} confirmLabel="确认安装" disabled={busyKey !== null || !pluginCanInstall(selectedEntry.plugin)} onConfirm={() => requestInstall(selectedEntry)} />
                    : <button type="button" disabled={busyKey !== null || !pluginCanInstall(selectedEntry.plugin)} onClick={() => requestInstall(selectedEntry)}><Download size={15} />{pluginCanInstall(selectedEntry.plugin) ? "安装" : pluginInstallPolicyLabel(selectedEntry.plugin)}</button>}
                  {selectedEntry.plugin.installed ? <InlineConfirmButton label="卸载" confirmLabel="确认卸载" disabled={busyKey !== null} onConfirm={() => void uninstallPlugin(selectedEntry.plugin)} /> : null}
                </div>
              </>
            ) : <div className="settings-plugin-empty is-detail"><Package size={28} /><strong>选择一个插件</strong><p>查看版本、来源、权限影响以及安装内容。</p></div>}
          </aside>
        </div>
      </section>

      <section className="settings-plugin-sources" data-setting-id="plugins.marketplace" tabIndex={-1}>
        <header><div><h2>Marketplace 来源</h2><p>管理官方、团队 Git 仓库、本地目录或 npm 插件源。</p></div><button type="button" disabled={busyKey !== null} onClick={() => void upgradeMarketplace(null)}><RefreshCw size={15} />升级全部来源</button></header>
        <div className="settings-plugin-source-form">
          <label><span>来源地址</span><input value={marketplaceSource} onChange={(event) => setMarketplaceSource(event.target.value)} placeholder="Git URL、npm 标识或本地路径" /></label>
          <label><span>分支 / Tag</span><input value={marketplaceRef} onChange={(event) => setMarketplaceRef(event.target.value)} placeholder="可选" /></label>
          <button type="button" disabled={busyKey !== null} onClick={() => void addMarketplace()}><Plus size={15} />添加来源</button>
        </div>
        <div className="settings-plugin-source-list">
          {marketplaces.map((marketplace) => <article key={marketplace.name}><span className="settings-plugin-source-icon"><Store size={16} /></span><div><strong>{marketplace.interface?.displayName ?? marketplace.name}</strong><p>{marketplace.path ?? "远程目录"} · {marketplace.plugins.length} 个插件</p></div><div><button type="button" disabled={busyKey !== null} onClick={() => void upgradeMarketplace(marketplace.name)}><RefreshCw size={14} />升级</button><InlineConfirmButton label="移除" confirmLabel="确认移除" disabled={busyKey !== null} onConfirm={() => void removeMarketplace(marketplace.name)} /></div></article>)}
        </div>
      </section>

      {operationState ? <p className={`settings-plugin-feedback${/失败|错误|不能为空|无法安装|不可安装|禁用/.test(operationState) ? " is-error" : ""}`}>{/失败|错误|不能为空|无法安装|不可安装|禁用/.test(operationState) ? <AlertTriangle size={15} /> : <ShieldCheck size={15} />}{operationState}</p> : null}
      {runtime.errors["plugin/list"] ? <p className="settings-plugin-feedback is-error"><AlertTriangle size={15} />{runtime.errors["plugin/list"]}</p> : null}

      {pendingInstall && permissionPreview ? <div className="settings-plugin-install-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setPendingInstall(null); }}><section className="settings-plugin-install-dialog" role="dialog" aria-modal="true" aria-label="插件安装确认">
        <header><span><ShieldCheck size={20} /></span><div><small>安装前检查</small><h2>{pluginDisplayName(pendingInstall.plugin)}</h2><p>确认插件来源、能力和需要注册的运行时组件。</p></div><button type="button" aria-label="关闭" onClick={() => setPendingInstall(null)}><X size={17} /></button></header>
        <div className="settings-plugin-install-source"><span>来源</span><strong>{pluginSourceLabel(pendingInstall.plugin.source)}</strong><span>认证</span><strong>{permissionPreview.authLabel}</strong></div>
        <div className="settings-plugin-install-impact">
          <div><strong>{permissionPreview.skills}</strong><span>Skills</span></div><div><strong>{permissionPreview.hooks}</strong><span>Hooks</span></div><div><strong>{permissionPreview.mcpServers}</strong><span>MCP</span></div><div><strong>{permissionPreview.apps}</strong><span>Apps</span></div>
        </div>
        <p className="settings-plugin-install-warning"><AlertTriangle size={15} />{permissionPreview.authPolicy === "ON_INSTALL" ? "安装流程可能要求完成应用认证。" : "插件可先安装，首次使用相关应用时需要完成认证。"}</p>
        <footer><button type="button" className="settings-secondary-action" onClick={() => setPendingInstall(null)}>取消</button><button type="button" disabled={busyKey !== null || !pluginCanInstall(pendingInstall.plugin)} onClick={() => void installPlugin(pendingInstall)}><Download size={15} />确认安装</button></footer>
      </section></div> : null}
    </div>
  );
}
