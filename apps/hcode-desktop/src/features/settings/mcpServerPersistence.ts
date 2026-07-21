import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { JsonValue } from "../../generated/app-server/serde_json/JsonValue";

export type StoredMcpServer = {
  config: JsonValue;
  enabled: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function jsonRecord(value: unknown): Record<string, JsonValue> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, JsonValue] => entry[1] !== undefined),
  );
}

export function readStoredMcpServers(runtime: AppServerRuntimeController): Record<string, StoredMcpServer> {
  const result: Record<string, StoredMcpServer> = {};
  const desktop = runtime.config?.config.desktop;
  const disabled = isRecord(desktop) ? jsonRecord(desktop.hcode_disabled_mcp_servers) : {};
  const active = jsonRecord(runtime.config?.config.mcp_servers);

  for (const [name, config] of Object.entries(disabled)) {
    result[name] = { config, enabled: false };
  }
  for (const [name, config] of Object.entries(active)) {
    result[name] = { config, enabled: true };
  }
  return result;
}

export async function writeStoredMcpServers(
  runtime: AppServerRuntimeController,
  servers: Record<string, StoredMcpServer>,
) {
  const active: Record<string, JsonValue> = {};
  const disabled: Record<string, JsonValue> = {};
  for (const [name, server] of Object.entries(servers)) {
    (server.enabled ? active : disabled)[name] = server.config;
  }

  await runtime.writeConfigValue({
    expectedVersion: null,
    filePath: null,
    keyPath: "mcp_servers",
    mergeStrategy: "replace",
    value: active,
  });
  await runtime.writeConfigValue({
    expectedVersion: null,
    filePath: null,
    keyPath: "desktop.hcode_disabled_mcp_servers",
    mergeStrategy: "replace",
    value: disabled,
  });
  await runtime.reloadMcpServers();
  await runtime.refreshCapabilityState();
}
