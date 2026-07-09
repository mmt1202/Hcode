import type { HcodeBotConnectionStatus } from "../../generated/app-server/v2/HcodeBotConnectionStatus";
import type { HcodeBotReadiness } from "../../generated/app-server/v2/HcodeBotReadiness";
import type { HcodeSecretValueSource } from "../../generated/app-server/v2/HcodeSecretValueSource";
import type { HcodeSecretValueStatus } from "../../generated/app-server/v2/HcodeSecretValueStatus";

export const botPlatformProfiles = [
  {
    endpoint: "http://127.0.0.1:43180/feishu",
    key: "bot-feishu",
    label: "飞书 / Lark",
    platform: "feishu",
  },
  {
    endpoint: "http://127.0.0.1:43180/wechat",
    key: "bot-wechat",
    label: "微信",
    platform: "weChat",
  },
  {
    endpoint: "http://127.0.0.1:43180/qq",
    key: "bot-qq",
    label: "QQ",
    platform: "qq",
  },
] as const;

export type BotPlatformProfile = (typeof botPlatformProfiles)[number];

export function botSecretRef(profile: BotPlatformProfile) {
  return `secret::hcode::${profile.key}`;
}

export function findBotConnection(
  connections: HcodeBotConnectionStatus[] | undefined,
  profile: BotPlatformProfile,
) {
  return connections?.find((connection) => connection.platform === profile.platform) ?? null;
}

export function findBotSecretStatus(
  statuses: HcodeSecretValueStatus[],
  profile: BotPlatformProfile,
) {
  return statuses.find((status) => status.namespace === "hcode" && status.key === profile.key) ?? null;
}

export function readinessLabel(readiness: HcodeBotReadiness | "notReturned") {
  switch (readiness) {
    case "ready":
      return "已就绪";
    case "disabled":
      return "已禁用";
    case "invalidConfig":
      return "配置无效";
    case "missingConfig":
      return "缺少配置";
    case "missingCredential":
      return "缺少凭证";
    case "missingEndpoint":
      return "缺少服务地址";
    case "notReturned":
      return "未返回";
  }
}

export function secretSourceLabel(source: HcodeSecretValueSource | "notReturned") {
  switch (source) {
    case "managedSecret":
      return "本机加密 Secret";
    case "environmentVariable":
      return "环境变量";
    case "missing":
      return "未配置";
    case "notReturned":
      return "未返回";
  }
}

export function selectBotPlatformStats(connections: HcodeBotConnectionStatus[] | undefined) {
  const rows = botPlatformProfiles.map((profile) => ({
    connection: findBotConnection(connections, profile),
    profile,
  }));

  return {
    configuredCredentials: rows.filter((row) => row.connection?.credentialConfigured).length,
    readyPlatforms: rows.filter((row) => row.connection?.readiness === "ready").length,
    rows,
    totalPlatforms: botPlatformProfiles.length,
  };
}
