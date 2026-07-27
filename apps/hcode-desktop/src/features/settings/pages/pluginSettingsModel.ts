import type { PluginAuthPolicy } from "../../../generated/app-server/v2/PluginAuthPolicy";
import type { PluginDetail } from "../../../generated/app-server/v2/PluginDetail";
import type { PluginSummary } from "../../../generated/app-server/v2/PluginSummary";

export type PluginWorkbenchFilter = "installed" | "updates" | "recommended" | "marketplace";

export type PluginWorkbenchEntry = {
  marketplaceName: string;
  marketplacePath: string | null;
  plugin: PluginSummary;
};

export function pluginDisplayName(plugin: PluginSummary) {
  return plugin.interface?.displayName ?? plugin.name;
}

export function pluginDescription(plugin: PluginSummary) {
  return plugin.interface?.shortDescription
    ?? plugin.interface?.longDescription
    ?? plugin.interface?.category
    ?? "插件未返回描述";
}

export function pluginHasUpdate(plugin: PluginSummary) {
  return Boolean(plugin.installed && plugin.localVersion && plugin.version && plugin.localVersion !== plugin.version);
}

export function pluginCanInstall(plugin: PluginSummary) {
  return plugin.installPolicy !== "NOT_AVAILABLE" && plugin.availability !== "DISABLED_BY_ADMIN";
}

export function pluginInstallPolicyLabel(plugin: PluginSummary) {
  if (plugin.availability === "DISABLED_BY_ADMIN") return "管理员已禁用";
  if (plugin.installPolicy === "NOT_AVAILABLE") return "当前不可安装";
  if (plugin.installPolicy === "INSTALLED_BY_DEFAULT") return "默认安装";
  return "允许安装";
}

export function pluginAuthPolicyLabel(policy: PluginAuthPolicy) {
  return policy === "ON_INSTALL" ? "安装时认证" : "首次使用时认证";
}

export function filterPluginEntries(
  entries: PluginWorkbenchEntry[],
  filter: PluginWorkbenchFilter,
  query: string,
  featuredIds: ReadonlySet<string>,
) {
  const normalized = query.trim().toLocaleLowerCase();
  return entries.filter(({ marketplaceName, plugin }) => {
    const matchesFilter = filter === "installed"
      ? plugin.installed
      : filter === "updates"
        ? pluginHasUpdate(plugin)
        : filter === "recommended"
          ? featuredIds.has(plugin.id)
          : true;
    if (!matchesFilter) return false;
    if (!normalized) return true;
    const searchable = [
      marketplaceName,
      plugin.name,
      pluginDisplayName(plugin),
      pluginDescription(plugin),
      plugin.interface?.category,
      pluginInstallPolicyLabel(plugin),
      pluginAuthPolicyLabel(plugin.authPolicy),
      ...(plugin.interface?.capabilities ?? []),
      ...plugin.keywords,
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return searchable.includes(normalized);
  });
}

export function pluginPermissionPreview(detail: PluginDetail | null, plugin: PluginSummary) {
  const capabilities = plugin.interface?.capabilities ?? [];
  return {
    authRequired: true,
    authPolicy: plugin.authPolicy,
    authLabel: pluginAuthPolicyLabel(plugin.authPolicy),
    skills: detail?.skills.length ?? 0,
    hooks: detail?.hooks.length ?? 0,
    apps: detail?.apps.length ?? 0,
    appTemplates: detail?.appTemplates.length ?? 0,
    mcpServers: detail?.mcpServers.length ?? 0,
    capabilities,
  };
}
