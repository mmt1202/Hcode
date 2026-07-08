import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsDataList } from "./SettingsDataList";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

export function PluginsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const plugins = runtime.plugins?.marketplaces.flatMap((marketplace) =>
    marketplace.plugins.map((plugin) => ({ marketplace: marketplace.name, plugin })),
  ) ?? [];
  const installedCount = plugins.filter(({ plugin }) => plugin.installed).length;

  return (
    <div className="settings-form-surface">
      <SettingsDataList
        title="真实插件列表"
        emptyLabel={runtime.errors["plugin/list"] ?? "app-server 返回 0 个 plugin。"}
        items={plugins.map(({ marketplace, plugin }) => ({
          id: `${marketplace}:${plugin.id}`,
          label: plugin.name,
          meta: `${marketplace} / ${plugin.source.type}`,
          status: plugin.installed ? "installed" : "available",
        }))}
      />
      <SettingsFieldGroup
        title="插件"
        fields={[
          "已安装插件",
          "可用插件",
          "插件来源",
          "启用 / 禁用",
          "安装 / 卸载 / 更新",
          "Dry-run 安装计划",
          "Plugin doctor",
          "包含的 skills / hooks / MCP servers",
          "Plugin warning / error",
        ]}
        values={{
          "已安装插件": `${installedCount}`,
          "可用插件": `${plugins.length}`,
          "插件来源": runtime.plugins?.marketplaces.map((marketplace) => marketplace.name).join(", ") || "未返回",
          "Plugin warning / error": runtime.plugins?.marketplaceLoadErrors.length ? `${runtime.plugins.marketplaceLoadErrors.length} load errors` : "无",
          "包含的 skills / hooks / MCP servers": plugins.length > 0 ? "需后端 detail API" : "无可用插件",
        }}
      />
    </div>
  );
}
