import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { Tool } from "../../../generated/app-server/Tool";
import { SettingsDataList } from "./SettingsDataList";

function presentTools(tools: { [key in string]?: Tool }) {
  return Object.values(tools).filter((tool): tool is Tool => tool !== undefined);
}

function serverLabel(serverName: string, title: string | null | undefined) {
  return title && title !== serverName ? `${title} (${serverName})` : serverName;
}

function joinPreview(values: string[], emptyLabel: string) {
  if (values.length === 0) return emptyLabel;
  const visible = values.slice(0, 5);
  const suffix = values.length > visible.length ? `, +${values.length - visible.length}` : "";
  return `${visible.join(", ")}${suffix}`;
}

export function McpSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const servers = runtime.mcpServers?.data ?? [];
  const toolCount = servers.reduce((total, server) => total + presentTools(server.tools).length, 0);
  const resourceCount = servers.reduce((total, server) => total + server.resources.length, 0);
  const templateCount = servers.reduce((total, server) => total + server.resourceTemplates.length, 0);
  const serverRows = servers.map((server) => {
    const tools = presentTools(server.tools);
    const resourceNames = server.resources.map((resource) => resource.title ?? resource.name);
    const templateNames = server.resourceTemplates.map((template) => template.title ?? template.name);

    return {
      id: server.name,
      label: serverLabel(server.name, server.serverInfo?.title),
      meta: server.serverInfo?.description ?? server.serverInfo?.websiteUrl ?? "MCP server returned by app-server",
      status: server.authStatus,
      details: [
        `Version: ${server.serverInfo?.version ?? "not advertised"}`,
        `Tools: ${tools.length}`,
        `Resources: ${server.resources.length}`,
        `Templates: ${server.resourceTemplates.length}`,
        `Resource names: ${joinPreview([...resourceNames, ...templateNames], "none")}`,
      ],
      badges: [
        `${tools.length} tools`,
        `${server.resources.length} resources`,
        `${server.resourceTemplates.length} templates`,
      ],
    };
  });

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <h2>MCP runtime summary</h2>
        <div className="settings-metric-grid">
          <div>
            <span>Servers</span>
            <strong>{servers.length}</strong>
          </div>
          <div>
            <span>Tools</span>
            <strong>{toolCount}</strong>
          </div>
          <div>
            <span>Resources</span>
            <strong>{resourceCount}</strong>
          </div>
          <div>
            <span>Templates</span>
            <strong>{templateCount}</strong>
          </div>
        </div>
        {runtime.errors["mcpServerStatus/list"] ? (
          <p className="integration-note">{runtime.errors["mcpServerStatus/list"]}</p>
        ) : null}
      </section>

      <SettingsDataList
        title="MCP servers"
        emptyLabel={runtime.errors["mcpServerStatus/list"] ?? "app-server 返回 0 个 MCP server。"}
        items={serverRows}
      />

      {servers.map((server) => {
        const tools = presentTools(server.tools);

        return (
          <section className="settings-field-group" key={`${server.name}-tools`}>
            <header className="settings-card-header">
              <div>
                <h2>{serverLabel(server.name, server.serverInfo?.title)}</h2>
                <p>
                  {server.serverInfo?.description ??
                    server.serverInfo?.websiteUrl ??
                    "app-server 已返回该 MCP server 的能力清单。"}
                </p>
              </div>
              <span className="settings-state-pill">{server.authStatus}</span>
            </header>

            <div className="settings-data-list">
              {tools.length === 0 ? <p className="integration-note">该 server 当前没有返回 tools。</p> : null}
              {tools.slice(0, 12).map((tool) => (
                <article className="settings-data-row" key={`${server.name}:${tool.name}`}>
                  <div>
                    <strong>{tool.title ?? tool.name}</strong>
                    <p>{tool.description ?? tool.name}</p>
                    <div className="settings-chip-row">
                      <span>{tool.name}</span>
                      {tool.outputSchema ? <span>output schema</span> : null}
                      {tool.annotations ? <span>annotations</span> : null}
                    </div>
                  </div>
                </article>
              ))}
              {tools.length > 12 ? (
                <p className="integration-note">还有 {tools.length - 12} 个 tool 未展开显示。</p>
              ) : null}
            </div>
          </section>
        );
      })}

      <section className="settings-field-group">
        <h2>Integration status</h2>
        <p className="integration-note">
          当前页面只展示 app-server 已公开的 MCP 状态。启用、禁用、重连、清除认证和信任策略需要后端提供对应
          RPC 后再接入，客户端不会放置未绑定真实 API 的假操作。
        </p>
      </section>
    </div>
  );
}
