import type { ConfigLayerMetadata } from "../../generated/app-server/v2/ConfigLayerMetadata";
import type { ConfigLayerSource } from "../../generated/app-server/v2/ConfigLayerSource";
import type { SettingsFieldDefinition, SettingsValueSource } from "./settingsSchema";

export type SettingsOriginInfo = {
  label: string;
  locked: boolean;
  source: SettingsValueSource;
  version: string | null;
};

export function settingsSourceFromConfigLayer(source: ConfigLayerSource): SettingsValueSource {
  switch (source.type) {
    case "mdm":
    case "enterpriseManaged":
    case "legacyManagedConfigTomlFromFile":
    case "legacyManagedConfigTomlFromMdm":
      return "managed";
    case "project":
      return "workspace";
    case "user":
      return "user";
    case "sessionFlags":
    case "system":
      return "local";
  }
}

export function configLayerSourceLabel(source: ConfigLayerSource): string {
  switch (source.type) {
    case "mdm":
      return `MDM · ${source.domain}/${source.key}`;
    case "enterpriseManaged":
      return `企业策略 · ${source.name}`;
    case "legacyManagedConfigTomlFromFile":
      return `旧版托管配置 · ${source.file}`;
    case "legacyManagedConfigTomlFromMdm":
      return "旧版 MDM 托管配置";
    case "project":
      return `当前项目 · ${source.dotCodexFolder}`;
    case "user":
      return source.profile ? `用户配置 · ${source.profile}` : `用户配置 · ${source.file}`;
    case "sessionFlags":
      return "当前会话临时覆盖";
    case "system":
      return `系统配置 · ${source.file}`;
  }
}

export function isManagedConfigLayer(source: ConfigLayerSource): boolean {
  return settingsSourceFromConfigLayer(source) === "managed";
}

export function originMetadataForKey(
  key: string,
  origins: Record<string, ConfigLayerMetadata | undefined> | null | undefined,
): ConfigLayerMetadata | null {
  if (!origins) return null;
  const direct = origins[key];
  if (direct) return direct;
  return Object.entries(origins)
    .filter(([originKey, metadata]) => metadata && (key.startsWith(`${originKey}.`) || originKey.startsWith(`${key}.`)))
    .sort(([left], [right]) => right.length - left.length)[0]?.[1] ?? null;
}

export function isConfigKeyManaged(
  key: string,
  origins: Record<string, ConfigLayerMetadata | undefined> | null | undefined,
): boolean {
  const metadata = originMetadataForKey(key, origins);
  return Boolean(metadata && isManagedConfigLayer(metadata.name));
}

export function areAnyConfigKeysManaged(
  keys: readonly string[],
  origins: Record<string, ConfigLayerMetadata | undefined> | null | undefined,
): boolean {
  return keys.some((key) => isConfigKeyManaged(key, origins));
}

export function originInfoFromMetadata(metadata: ConfigLayerMetadata | null | undefined): SettingsOriginInfo | null {
  if (!metadata) return null;
  const source = settingsSourceFromConfigLayer(metadata.name);
  return {
    label: configLayerSourceLabel(metadata.name),
    locked: source === "managed",
    source,
    version: metadata.version || null,
  };
}

export function originInfoForField(
  field: SettingsFieldDefinition | null | undefined,
  origins: Record<string, ConfigLayerMetadata | undefined> | null | undefined,
): SettingsOriginInfo | null {
  if (!field?.configKeys?.length || !origins) return null;
  for (const key of field.configKeys) {
    const metadata = originMetadataForKey(key, origins);
    if (metadata) return originInfoFromMetadata(metadata);
  }
  return null;
}
