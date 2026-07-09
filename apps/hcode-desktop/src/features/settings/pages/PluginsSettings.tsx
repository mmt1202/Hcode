import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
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
    "No plugin description returned";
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
    marketplace.plugins.map((plugin) => ({ marketplace: marketplace.name, plugin })),
  ) ?? [];
  const installedCount = plugins.filter(({ plugin }) => plugin.installed).length;
  const enabledCount = plugins.filter(({ plugin }) => plugin.enabled).length;
  const featuredIds = new Set(runtime.plugins?.featuredPluginIds ?? []);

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

      <SettingsDataList
        title="Plugins"
        emptyLabel={runtime.errors["plugin/list"] ?? "app-server 返回 0 个 plugin。"}
        items={plugins.map(({ marketplace, plugin }) => ({
          id: `${marketplace}:${plugin.id}`,
          label: plugin.interface?.displayName ?? plugin.name,
          meta: pluginDescription(plugin),
          status: plugin.installed ? (plugin.enabled ? "enabled" : "installed") : plugin.installPolicy,
          details: [
            `Marketplace: ${marketplace}`,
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

      {runtime.plugins?.marketplaceLoadErrors.length ? (
        <SettingsDataList
          title="Marketplace load errors"
          emptyLabel="No marketplace load errors."
          items={runtime.plugins.marketplaceLoadErrors.map((error) => ({
            id: `${error.marketplacePath}:${error.message}`,
            label: error.marketplacePath,
            meta: error.message,
            status: "load failed",
          }))}
        />
      ) : null}

      <section className="settings-field-group">
        <h2>Integration status</h2>
        <p className="integration-note">
          当前页面只展示 <code>plugin/list</code> 的真实返回。安装、卸载、更新、dry-run 安装计划、plugin doctor
          和插件包含的 skills/hooks/MCP server 详情需要 app-server 暴露对应 RPC 后再接入。
        </p>
      </section>
    </div>
  );
}
