import { useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { JsonValue } from "../../../generated/app-server/serde_json/JsonValue";
import type { McpResourceReadResponse } from "../../../generated/app-server/v2/McpResourceReadResponse";
import type { McpServerToolCallResponse } from "../../../generated/app-server/v2/McpServerToolCallResponse";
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
  const toolOptions = useMemo(
    () => servers.flatMap((server) =>
      presentTools(server.tools).map((tool) => ({
        id: `${server.name}:${tool.name}`,
        server: server.name,
        tool,
      })),
    ),
    [servers],
  );
  const toolCount = servers.reduce((total, server) => total + presentTools(server.tools).length, 0);
  const resourceCount = servers.reduce((total, server) => total + server.resources.length, 0);
  const templateCount = servers.reduce((total, server) => total + server.resourceTemplates.length, 0);
  const [operationState, setOperationState] = useState<string | null>(null);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [resourceResult, setResourceResult] = useState<McpResourceReadResponse | null>(null);
  const [selectedToolId, setSelectedToolId] = useState(toolOptions[0]?.id ?? "");
  const [toolArgs, setToolArgs] = useState("{}");
  const [toolResult, setToolResult] = useState<McpServerToolCallResponse | null>(null);
  const selectedTool = toolOptions.find((option) => option.id === selectedToolId) ?? toolOptions[0] ?? null;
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

  async function reloadServers() {
    setOperationState("正在调用 config/mcpServer/reload...");
    try {
      await runtime.reloadMcpServers();
      setOperationState("MCP server 已重新加载");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "MCP reload 失败");
    }
  }

  async function loginServer(name: string) {
    setOperationState(`正在调用 mcpServer/oauth/login：${name}`);
    try {
      const response = await runtime.loginMcpServer({
        name,
        scopes: null,
        threadId: runtime.selectedThreadId,
        timeoutSecs: null,
      });
      setAuthUrl(response.authorizationUrl);
      setOperationState("OAuth URL 已返回");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "MCP OAuth 启动失败");
    }
  }

  async function readResource(server: string, uri: string) {
    setOperationState(`正在读取 MCP resource：${server}`);
    try {
      const response = await runtime.readMcpResource({
        server,
        threadId: runtime.selectedThreadId,
        uri,
      });
      setResourceResult(response);
      setOperationState(`已读取 ${response.contents.length} 个 resource content`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "MCP resource 读取失败");
    }
  }

  async function callSelectedTool() {
    if (!selectedTool) {
      setOperationState("没有可调用的 MCP tool");
      return;
    }
    if (!runtime.selectedThreadId) {
      setOperationState("MCP tool call 需要先选择真实线程");
      return;
    }

    setOperationState(`正在调用 MCP tool：${selectedTool.server}/${selectedTool.tool.name}`);
    try {
      const parsedArgs = (toolArgs.trim() ? JSON.parse(toolArgs) : {}) as JsonValue;
      const response = await runtime.runMcpTool({
        arguments: parsedArgs,
        server: selectedTool.server,
        threadId: runtime.selectedThreadId,
        tool: selectedTool.tool.name,
      });
      setToolResult(response);
      setOperationState(response.isError ? "MCP tool 返回错误结果" : "MCP tool 调用完成");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "MCP tool 调用失败");
    }
  }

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
        <div className="settings-chip-row">
          <button type="button" onClick={() => void reloadServers()}>
            Reload MCP
          </button>
        </div>
        {runtime.errors["mcpServerStatus/list"] ? (
          <p className="integration-note">{runtime.errors["mcpServerStatus/list"]}</p>
        ) : null}
        {operationState ? <p className="integration-note">{operationState}</p> : null}
        {authUrl ? <p className="integration-note">OAuth URL: {authUrl}</p> : null}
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
            <div className="settings-chip-row">
              <button type="button" onClick={() => void loginServer(server.name)}>
                OAuth
              </button>
              {server.resources[0] ? (
                <button type="button" onClick={() => void readResource(server.name, server.resources[0].uri)}>
                  读取首个 resource
                </button>
              ) : null}
            </div>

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
        <header className="settings-card-header">
          <div>
            <h2>MCP tool call</h2>
            <p>
              调用真实 <code>mcpServer/tool/call</code>，参数必须是 JSON，并绑定当前线程。
            </p>
          </div>
          <span className="settings-state-pill">{runtime.selectedThreadId ?? "no thread"}</span>
        </header>
        <div className="settings-inline-form single">
          <label>
            <span>Tool</span>
            <select value={selectedTool?.id ?? selectedToolId} onChange={(event) => setSelectedToolId(event.target.value)}>
              {toolOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.server} / {option.tool.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Arguments JSON</span>
            <textarea value={toolArgs} onChange={(event) => setToolArgs(event.target.value)} />
          </label>
          <button type="button" onClick={() => void callSelectedTool()}>
            调用 tool
          </button>
        </div>
      </section>

      <SettingsDataList
        title="MCP resource result"
        emptyLabel="尚未读取 MCP resource。"
        items={(resourceResult?.contents ?? []).map((content, index) => ({
          id: `${content.uri}:${index}`,
          label: content.uri,
          meta: "text" in content ? content.text.slice(0, 240) : `blob ${content.blob.length} chars`,
          status: content.mimeType ?? "no mime",
          badges: ["resource"],
        }))}
      />

      <SettingsDataList
        title="MCP tool result"
        emptyLabel="尚未调用 MCP tool。"
        items={toolResult ? [
          {
            id: selectedTool?.id ?? "tool-result",
            label: selectedTool ? `${selectedTool.server}/${selectedTool.tool.name}` : "MCP tool",
            meta: JSON.stringify(toolResult.structuredContent ?? toolResult.content).slice(0, 320),
            status: toolResult.isError ? "error" : "ok",
            badges: ["tool call"],
          },
        ] : []}
      />

      <section className="settings-field-group">
        <h2>Integration status</h2>
        <p className="integration-note">
          当前页面通过真实 app-server 读取 MCP server、OAuth、resource 和 tool call 状态。
        </p>
      </section>
    </div>
  );
}
