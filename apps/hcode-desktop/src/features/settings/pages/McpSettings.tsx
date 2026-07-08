import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsDataList } from "./SettingsDataList";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

export function McpSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const servers = runtime.mcpServers?.data ?? [];
  const toolCount = servers.reduce((total, server) => total + Object.keys(server.tools).length, 0);
  const resourceCount = servers.reduce((total, server) => total + server.resources.length, 0);

  return (
    <div className="settings-form-surface">
      <SettingsDataList
        title="真实 MCP server 列表"
        emptyLabel={runtime.errors["mcpServerStatus/list"] ?? "app-server 返回 0 个 MCP server。"}
        items={servers.map((server) => ({
          id: server.name,
          label: server.name,
          meta: `${Object.keys(server.tools).length} tools, ${server.resources.length} resources`,
          status: server.authStatus,
        }))}
      />
      <SettingsFieldGroup
        title="MCP 服务器"
        fields={[
          "Server 列表",
          "Transport: stdio / http / sse",
          "状态: connected / initializing / deferred / failed / disabled",
          "Command / args / url",
          "Env keys / headers keys",
          "Tools / prompts / resources 数量",
          "OAuth 状态",
          "启用 / 禁用",
          "重连",
          "清除认证",
          "信任 read-only tools",
          "查看 server tools",
        ]}
        values={{
          "OAuth 状态": servers.map((server) => `${server.name}:${server.authStatus}`).join(", ") || "未返回",
          "Server 列表": `${servers.length} servers`,
          "Tools / prompts / resources 数量": `${toolCount} tools, ${resourceCount} resources`,
          "状态: connected / initializing / deferred / failed / disabled": servers.length > 0 ? "已从 app-server 读取" : "未返回",
          "查看 server tools": toolCount > 0 ? "available" : "none",
        }}
      />
    </div>
  );
}
