import { useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { PluginDetail } from "../../../generated/app-server/v2/PluginDetail";
import type { PluginSource } from "../../../generated/app-server/v2/PluginSource";
import type { PluginSummary } from "../../../generated/app-server/v2/PluginSummary";
import { SettingsDataList } from "./SettingsDataList";

function pluginSourceLabel(source: PluginSource) {
  if (source.type === "local") return `local ${source.path}`;
  if (source.type === "git") return `git ${source.url}${source.refName ? `#${source.refName}` : ""}`;
  if (source.type === "npm") return `npm ${source.package}${source.version ? `@${source.version}` : ""}`;
  return "remote marketplace";
}

function pluginDescription(plugin: PluginSummary) {
  return plugin.interface?.shortDescription ??
    plugin.interface?.longDescription ??
    plugin.interface?.category ??
    "插件未返回描述";
}

function pluginVersion(plugin: PluginSummary) {
  if (plugin.localVersion && plugin.version && plugin.localVersion !== plugin.version) {
    return `${plugin.localVersion} / remote ${plugin.version}`;
  }

  return plugin.localVersion ?? plugin.version ?? "no version";
}

export function PluginsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const marketplaces = runtime.plugins?.marketplaces ?? [];
  const plugins = runtime.plugins?.marketplaces.flatMap((marketplace) =>
    marketplace.plugins.map((plugin) => ({ marketplaceName: marketplace.name, marketplacePath: marketplace.path, plugin })),
  ) ?? [];
  const installedCount = plugins.filter(({ plugin }) => plugin.installed).length;
  const enabledCount = plugins.filter(({ plugin }) => plugin.enabled).length;
  const featuredIds = new Set(runtime.plugins?.featuredPluginIds ?? []);
  const [operationState, setOperationState] = useState<string | null>(null);
  const [pluginDetail, setPluginDetail] = useState<PluginDetail | null>(null);
  const [marketplaceSource, setMarketplaceSource] = useState("");
  const [marketplaceRef, setMarketplaceRef] = useState("");

  async function addMarketplace() {
    const source = marketplaceSource.trim();
    if (!source) {
      setOperationState("Marketplace source 不能为空");
      return;
    }

    setOperationState(`正在添加 marketplace：${source}`);
    try {
      const response = await runtime.addMarketplace({
        refName: marketplaceRef.trim() || null,
        source,
        sparsePaths: null,
      });
      setOperationState(`Marketplace ${response.alreadyAdded ? "已存在" : "已添加"}：${response.marketplaceName}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "添加 marketplace 失败");
    }
  }

  async function removeMarketplace(marketplaceName: string) {
    setOperationState(`正在移除 marketplace：${marketplaceName}`);
    try {
      const response = await runtime.removeMarketplace({ marketplaceName });
      setOperationState(`已移除 ${response.marketplaceName}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "移除 marketplace 失败");
    }
  }

  async function upgradeMarketplace(marketplaceName: string | null) {
    setOperationState(marketplaceName ? `正在升级 marketplace：${marketplaceName}` : "正在升级全部 marketplace...");
    try {
      const response = await runtime.upgradeMarketplace({ marketplaceName });
      setOperationState(`升级完成：${response.upgradedRoots.length} roots，${response.errors.length} errors`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "升级 marketplace 失败");
    }
  }

  async function readPlugin(marketplaceName: string, marketplacePath: string | null, plugin: PluginSummary) {
    setOperationState(`正在读取 plugin：${plugin.name}`);
    try {
      const response = await runtime.readPlugin({
        marketplacePath,
        pluginName: plugin.name,
        remoteMarketplaceName: marketplacePath ? null : marketplaceName,
      });
      setPluginDetail(response.plugin);
      setOperationState(`已读取 ${response.plugin.summary.name}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "读取 plugin 失败");
    }
  }

  async function installPlugin(marketplaceName: string, marketplacePath: string | null, plugin: PluginSummary) {
    setOperationState(`正在安装 plugin：${plugin.name}`);
    try {
      const response = await runtime.installPlugin({
        marketplacePath,
        pluginName: plugin.name,
        remoteMarketplaceName: marketplacePath ? null : marketplaceName,
      });
      setOperationState(`安装请求已完成，auth policy: ${response.authPolicy}，需认证 app: ${response.appsNeedingAuth.length}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "安装 plugin 失败");
    }
  }

  async function uninstallPlugin(plugin: PluginSummary) {
    setOperationState(`正在卸载 plugin：${plugin.name}`);
    try {
      await runtime.uninstallPlugin({ pluginId: plugin.id });
      setOperationState(`已卸载 ${plugin.name}`);
      if (pluginDetail?.summary.id === plugin.id) {
        setPluginDetail(null);
      }
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "卸载 plugin 失败");
    }
  }

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <h2>Plugin runtime summary</h2>
        <div className="settings-metric-grid">
          <div>
            <span>Marketplaces</span>
            <strong>{marketplaces.length}</strong>
          </div>
          <div>
            <span>Plugins</span>
            <strong>{plugins.length}</strong>
          </div>
          <div>
            <span>Installed</span>
            <strong>{installedCount}</strong>
          </div>
          <div>
            <span>Enabled</span>
            <strong>{enabledCount}</strong>
          </div>
        </div>
        {runtime.errors["plugin/list"] ? <p className="integration-note">{runtime.errors["plugin/list"]}</p> : null}
      </section>

      <SettingsDataList
        title="Plugin marketplaces"
        emptyLabel={runtime.errors["plugin/list"] ?? "app-server 返回 0 个 marketplace。"}
        items={marketplaces.map((marketplace) => ({
          id: marketplace.name,
          label: marketplace.interface?.displayName ?? marketplace.name,
          meta: marketplace.path ?? "remote catalog",
          status: `${marketplace.plugins.length} plugins`,
          details: [
            `Name: ${marketplace.name}`,
            `Path: ${marketplace.path ?? "not local"}`,
          ],
        }))}
      />

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Marketplace 操作</h2>
            <p>插件源管理走真实 <code>marketplace/add</code>、<code>marketplace/remove</code>、<code>marketplace/upgrade</code>。</p>
          </div>
          <button type="button" onClick={() => void upgradeMarketplace(null)}>升级全部</button>
        </header>
        <div className="settings-inline-form">
          <label>
            <span>Source</span>
            <input value={marketplaceSource} onChange={(event) => setMarketplaceSource(event.target.value)} />
          </label>
          <label>
            <span>Ref</span>
            <input value={marketplaceRef} onChange={(event) => setMarketplaceRef(event.target.value)} />
          </label>
          <button type="button" onClick={() => void addMarketplace()}>添加源</button>
        </div>
        <div className="settings-data-list">
          {marketplaces.map((marketplace) => (
            <article className="settings-data-row" key={`${marketplace.name}:marketplace-actions`}>
              <div>
                <strong>{marketplace.interface?.displayName ?? marketplace.name}</strong>
                <p>{marketplace.path ?? "remote catalog"} · {marketplace.plugins.length} plugins</p>
              </div>
              <div className="settings-row-actions">
                <button type="button" onClick={() => void upgradeMarketplace(marketplace.name)}>升级</button>
                <button type="button" onClick={() => void removeMarketplace(marketplace.name)}>移除</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <SettingsDataList
        title="Plugins"
        emptyLabel={runtime.errors["plugin/list"] ?? "app-server 返回 0 个 plugin。"}
        items={plugins.map(({ marketplaceName, plugin }) => ({
          id: `${marketplaceName}:${plugin.id}`,
          label: plugin.interface?.displayName ?? plugin.name,
          meta: pluginDescription(plugin),
          status: plugin.installed ? (plugin.enabled ? "enabled" : "installed") : plugin.installPolicy,
          details: [
            `Marketplace: ${marketplaceName}`,
            `Version: ${pluginVersion(plugin)}`,
            `Source: ${pluginSourceLabel(plugin.source)}`,
            `Availability: ${plugin.availability}`,
            `Install policy: ${plugin.installPolicy}`,
            `Auth policy: ${plugin.authPolicy}`,
          ],
          badges: [
            plugin.source.type,
            plugin.installed ? "installed" : "not installed",
            plugin.enabled ? "enabled" : "disabled",
            ...(featuredIds.has(plugin.id) ? ["featured"] : []),
            ...(plugin.interface?.capabilities ?? []).slice(0, 4),
          ],
        }))}
      />

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Plugin 操作</h2>
            <p>
              读取、安装、卸载都调用真实 <code>plugin/read</code>、<code>plugin/install</code>、
              <code>plugin/uninstall</code>。
            </p>
          </div>
          <span className="settings-state-pill">{runtime.connection.status}</span>
        </header>
        {operationState ? <p className="integration-note">{operationState}</p> : null}
        <div className="settings-data-list">
          {plugins.map(({ marketplaceName, marketplacePath, plugin }) => (
            <article className="settings-data-row" key={`${marketplaceName}:${plugin.id}:actions`}>
              <div>
                <strong>{plugin.interface?.displayName ?? plugin.name}</strong>
                <p>{marketplaceName} · {plugin.installed ? "installed" : plugin.installPolicy}</p>
              </div>
              <div className="settings-row-actions">
                <button type="button" onClick={() => void readPlugin(marketplaceName, marketplacePath, plugin)}>
                  详情
                </button>
                <button type="button" onClick={() => void installPlugin(marketplaceName, marketplacePath, plugin)}>
                  安装
                </button>
                <button type="button" onClick={() => void uninstallPlugin(plugin)}>
                  卸载
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <SettingsDataList
        title="Plugin detail"
        emptyLabel="尚未读取 plugin 详情。"
        items={pluginDetail ? [
          {
            id: pluginDetail.summary.id,
            label: pluginDetail.summary.interface?.displayName ?? pluginDetail.summary.name,
            meta: pluginDetail.description ?? pluginDescription(pluginDetail.summary),
            status: pluginDetail.summary.installed ? "installed" : pluginDetail.summary.installPolicy,
            details: [
              `Marketplace: ${pluginDetail.marketplaceName}`,
              `Skills: ${pluginDetail.skills.length}`,
              `Hooks: ${pluginDetail.hooks.length}`,
              `Apps: ${pluginDetail.apps.length}`,
              `App templates: ${pluginDetail.appTemplates.length}`,
              `MCP servers: ${pluginDetail.mcpServers.join(", ") || "none"}`,
              `Share URL: ${pluginDetail.shareUrl ?? "未返回"}`,
            ],
            badges: [
              pluginDetail.summary.source.type,
              pluginDetail.summary.authPolicy,
              ...pluginDetail.summary.keywords.slice(0, 4),
            ],
          },
        ] : []}
      />

      {runtime.plugins?.marketplaceLoadErrors.length ? (
        <SettingsDataList
          title="Marketplace load errors"
          emptyLabel="没有 marketplace 加载错误。"
          items={runtime.plugins.marketplaceLoadErrors.map((error) => ({
            id: `${error.marketplacePath}:${error.message}`,
            label: error.marketplacePath,
            meta: error.message,
            status: "load failed",
          }))}
        />
      ) : null}

      <p className="integration-note">
        当前页面通过真实 app-server 读取 marketplace、plugin 详情，并执行安装和卸载操作。
      </p>
    </div>
  );
}
