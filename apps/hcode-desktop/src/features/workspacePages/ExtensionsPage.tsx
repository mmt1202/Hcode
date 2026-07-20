import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { PluginDetail } from "../../generated/app-server/v2/PluginDetail";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function ExtensionsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const mcpServers = runtime.mcpServers?.data ?? [];
  const skills = (runtime.skills?.data ?? []).flatMap((entry) => entry.skills.map((skill) => ({ cwd: entry.cwd, skill })));
  const plugins = (runtime.plugins?.marketplaces ?? []).flatMap((marketplace) =>
    marketplace.plugins.map((plugin) => ({ marketplaceName: marketplace.name, marketplacePath: marketplace.path, plugin })),
  );
  const [operationState, setOperationState] = useState<string | null>(null);
  const [pluginDetail, setPluginDetail] = useState<PluginDetail | null>(null);
  const [marketplaceSource, setMarketplaceSource] = useState("");
  const [marketplaceRef, setMarketplaceRef] = useState("");
  const [activeSection, setActiveSection] = useState<"plugins" | "mcp" | "skills">("plugins");

  async function reloadMcp() {
    setOperationState("正在刷新 MCP...");
    try {
      await runtime.reloadMcpServers();
      await runtime.refreshCapabilityState();
      setOperationState("MCP 已刷新");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "MCP 刷新失败");
    }
  }

  async function loginMcp(name: string) {
    setOperationState(`正在启动 MCP OAuth：${name}`);
    try {
      const response = await runtime.loginMcpServer({
        name,
        scopes: null,
        threadId: runtime.selectedThreadId,
        timeoutSecs: null,
      });
      setOperationState(`OAuth URL: ${response.authorizationUrl}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "MCP OAuth 失败");
    }
  }

  async function toggleSkill(path: string, enabled: boolean) {
    setOperationState(`正在${enabled ? "禁用" : "启用"} skill...`);
    try {
      const response = await runtime.setSkillEnabled({
        enabled: !enabled,
        name: null,
        path,
      });
      await runtime.refreshCapabilityState();
      setOperationState(`Skill effectiveEnabled=${response.effectiveEnabled}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "Skill 操作失败");
    }
  }

  async function installPlugin(marketplaceName: string, marketplacePath: string | null, pluginName: string) {
    setOperationState(`正在安装 plugin：${pluginName}`);
    try {
      const response = await runtime.installPlugin({
        marketplacePath,
        pluginName,
        remoteMarketplaceName: marketplacePath ? null : marketplaceName,
      });
      await runtime.refreshCapabilityState();
      setOperationState(
        `Plugin 安装完成：${pluginName} · auth=${response.authPolicy} · appsNeedAuth=${response.appsNeedingAuth.length}`,
      );
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "Plugin 安装失败");
    }
  }

  async function readPlugin(marketplaceName: string, marketplacePath: string | null, pluginName: string) {
    setOperationState(`正在读取 plugin 详情：${pluginName}`);
    try {
      const response = await runtime.readPlugin({
        marketplacePath,
        pluginName,
        remoteMarketplaceName: marketplacePath ? null : marketplaceName,
      });
      setPluginDetail(response.plugin);
      setOperationState(`已读取 plugin：${response.plugin.summary.name}`);
    } catch (error) {
      setPluginDetail(null);
      setOperationState(error instanceof Error ? error.message : "读取 plugin 详情失败");
    }
  }

  async function uninstallPlugin(pluginId: string, pluginName: string) {
    setOperationState(`正在卸载 plugin：${pluginName}`);
    try {
      await runtime.uninstallPlugin({ pluginId });
      await runtime.refreshCapabilityState();
      if (pluginDetail?.summary.id === pluginId) {
        setPluginDetail(null);
      }
      setOperationState(`Plugin 已卸载：${pluginName}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "Plugin 卸载失败");
    }
  }

  async function addMarketplace() {
    const source = marketplaceSource.trim();
    if (!source) {
      setOperationState("请输入 marketplace source");
      return;
    }

    setOperationState("正在添加 marketplace...");
    try {
      const response = await runtime.addMarketplace({
        refName: marketplaceRef.trim() || null,
        source,
        sparsePaths: null,
      });
      await runtime.refreshCapabilityState();
      setMarketplaceSource("");
      setMarketplaceRef("");
      setOperationState(`Marketplace ${response.alreadyAdded ? "已存在" : "已添加"}：${response.marketplaceName}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "添加 marketplace 失败");
    }
  }

  async function removeMarketplace(marketplaceName: string) {
    setOperationState(`正在移除 marketplace：${marketplaceName}`);
    try {
      const response = await runtime.removeMarketplace({ marketplaceName });
      await runtime.refreshCapabilityState();
      setOperationState(`Marketplace 已移除：${response.marketplaceName}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "移除 marketplace 失败");
    }
  }

  async function upgradeMarketplace(marketplaceName: string | null) {
    setOperationState(marketplaceName ? `正在升级 marketplace：${marketplaceName}` : "正在升级全部 marketplace...");
    try {
      const response = await runtime.upgradeMarketplace({ marketplaceName });
      await runtime.refreshCapabilityState();
      setOperationState(`升级完成：${response.upgradedRoots.length} roots，${response.errors.length} errors`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "升级 marketplace 失败");
    }
  }

  return (
    <div className="workspace-page extensions-page">
      <header className="workspace-page-header">
        <div>
          <h2>插件</h2>
          <p>管理 Codex 使用的 Plugins、MCP 和 Skills。</p>
        </div>
        <div className="workspace-page-actions">
          <button type="button" className="workspace-action-button" onClick={() => void runtime.refreshCapabilityState()}>
            刷新
          </button>
        </div>
      </header>

      {operationState ? <p className="integration-note">{operationState}</p> : null}

      <nav className="workspace-section-tabs" aria-label="扩展类型">
        <button type="button" aria-pressed={activeSection === "plugins"} onClick={() => setActiveSection("plugins")}>Plugins <span>{plugins.length}</span></button>
        <button type="button" aria-pressed={activeSection === "mcp"} onClick={() => setActiveSection("mcp")}>MCP <span>{mcpServers.length}</span></button>
        <button type="button" aria-pressed={activeSection === "skills"} onClick={() => setActiveSection("skills")}>Skills <span>{skills.length}</span></button>
      </nav>

      {activeSection === "plugins" ? <>
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Marketplace 管理</h2>
            <p>使用 app-server 的 marketplace/add、marketplace/remove、marketplace/upgrade 管理插件源。</p>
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
          {(runtime.plugins?.marketplaces ?? []).map((marketplace) => (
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
        emptyLabel={runtime.errors["plugin/list"] ?? "app-server 当前没有返回 plugins。"}
        items={plugins.map(({ marketplaceName, plugin }) => ({
          id: `${marketplaceName}:${plugin.id}`,
          label: plugin.interface?.displayName ?? plugin.name,
          meta: plugin.interface?.shortDescription ?? plugin.source.type,
          status: plugin.installed ? (plugin.enabled ? "enabled" : "installed") : plugin.installPolicy,
          badges: [marketplaceName, plugin.source.type],
        }))}
      />

      <section className="settings-field-group">
        <h2>Plugin 操作</h2>
        <div className="settings-data-list">
          {plugins.map(({ marketplaceName, marketplacePath, plugin }) => (
            <article className="settings-data-row" key={`${marketplaceName}:${plugin.id}:quick-actions`}>
              <div>
                <strong>{plugin.interface?.displayName ?? plugin.name}</strong>
                <p>{marketplaceName} · {plugin.installed ? "installed" : plugin.installPolicy}</p>
              </div>
              <div className="settings-row-actions">
                <button type="button" onClick={() => void readPlugin(marketplaceName, marketplacePath, plugin.name)}>详情</button>
                {!plugin.installed ? <button type="button" onClick={() => void installPlugin(marketplaceName, marketplacePath, plugin.name)}>安装</button> : null}
                {plugin.installed ? <button type="button" onClick={() => void uninstallPlugin(plugin.id, plugin.name)}>卸载</button> : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      {pluginDetail ? <SettingsDataList
        title="Plugin 详情"
        emptyLabel=""
        items={[{
          id: pluginDetail.summary.id,
          label: pluginDetail.summary.interface?.displayName ?? pluginDetail.summary.name,
          meta: pluginDetail.description ?? pluginDetail.summary.interface?.longDescription ?? pluginDetail.summary.interface?.shortDescription ?? pluginDetail.summary.source.type,
          status: pluginDetail.summary.installed ? "installed" : pluginDetail.summary.installPolicy,
          details: [
            `Marketplace: ${pluginDetail.marketplaceName}`,
            `Skills: ${pluginDetail.skills.length}`,
            `Hooks: ${pluginDetail.hooks.length}`,
            `Apps: ${pluginDetail.apps.length}`,
            `MCP servers: ${pluginDetail.mcpServers.join(", ") || "none"}`,
          ],
          badges: [pluginDetail.summary.source.type, pluginDetail.summary.authPolicy],
        }]}
      /> : null}
      </> : null}

      {activeSection === "mcp" ? <>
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

      <section className="settings-field-group">
        <header className="settings-card-header"><div><h2>MCP 操作</h2><p>刷新服务器或启动需要的 OAuth 登录。</p></div><button type="button" onClick={() => void reloadMcp()}>重新加载</button></header>
        <div className="settings-data-list">
          {mcpServers.map((server) => (
            <article className="settings-data-row" key={`${server.name}:quick-actions`}>
              <div>
                <strong>{server.serverInfo?.title ?? server.name}</strong>
                <p>{server.authStatus} · {Object.keys(server.tools).length} tools</p>
              </div>
              <button type="button" onClick={() => void loginMcp(server.name)}>
                OAuth
              </button>
            </article>
          ))}
        </div>
      </section>
      </> : null}

      {activeSection === "skills" ? <>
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

      <section className="settings-field-group">
        <h2>Skill 操作</h2>
        <div className="settings-data-list">
          {skills.map(({ cwd, skill }) => (
            <article className="settings-data-row" key={`${cwd}:${skill.path}:quick-actions`}>
              <div>
                <strong>{skill.interface?.displayName ?? skill.name}</strong>
                <p>{cwd} · {skill.enabled ? "enabled" : "disabled"}</p>
              </div>
              <button type="button" onClick={() => void toggleSkill(String(skill.path), skill.enabled)}>
                {skill.enabled ? "禁用" : "启用"}
              </button>
            </article>
          ))}
        </div>
      </section>
      </> : null}
    </div>
  );
}
