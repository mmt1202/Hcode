import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function ExtensionsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const mcpServers = runtime.mcpServers?.data ?? [];
  const skills = (runtime.skills?.data ?? []).flatMap((entry) => entry.skills.map((skill) => ({ cwd: entry.cwd, skill })));
  const plugins = (runtime.plugins?.marketplaces ?? []).flatMap((marketplace) =>
    marketplace.plugins.map((plugin) => ({ marketplace: marketplace.name, plugin })),
  );

  return (
    <div className="workspace-page extensions-page">
      <header className="workspace-page-header">
        <div>
          <h2>扩展中心</h2>
          <p>MCP、Skills、Plugins 的桌面集中视图，全部来自 app-server 当前返回数据。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{mcpServers.length} MCP</span>
          <span className="settings-state-pill">{skills.length} Skills</span>
          <span className="settings-state-pill">{plugins.length} Plugins</span>
        </div>
      </header>

      <SettingsDataList
        title="MCP servers"
        emptyLabel={runtime.errors["mcpServerStatus/list"] ?? "app-server 当前没有返回 MCP server。"}
        items={mcpServers.map((server) => ({
          id: server.name,
          label: server.serverInfo?.title ?? server.name,
          meta: server.serverInfo?.description ?? `${Object.keys(server.tools).length} tools`,
          status: server.authStatus,
          badges: [`${Object.keys(server.tools).length} tools`, `${server.resources.length} resources`],
        }))}
      />

      <SettingsDataList
        title="Skills"
        emptyLabel={runtime.errors["skills/list"] ?? "app-server 当前没有返回 skills。"}
        items={skills.map(({ cwd, skill }) => ({
          id: `${cwd}:${skill.path}`,
          label: skill.interface?.displayName ?? skill.name,
          meta: skill.interface?.shortDescription ?? skill.description,
          status: skill.enabled ? "enabled" : "disabled",
          badges: [skill.scope, cwd],
        }))}
      />

      <SettingsDataList
        title="Plugins"
        emptyLabel={runtime.errors["plugin/list"] ?? "app-server 当前没有返回 plugins。"}
        items={plugins.map(({ marketplace, plugin }) => ({
          id: `${marketplace}:${plugin.id}`,
          label: plugin.interface?.displayName ?? plugin.name,
          meta: plugin.interface?.shortDescription ?? plugin.source.type,
          status: plugin.installed ? (plugin.enabled ? "enabled" : "installed") : plugin.installPolicy,
          badges: [marketplace, plugin.source.type],
        }))}
      />
    </div>
  );
}

