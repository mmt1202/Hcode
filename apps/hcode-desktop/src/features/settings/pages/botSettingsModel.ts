export type BotPlatformId = "qq" | "weChat" | "feishu";

export type BotConnectionModel = {
  platform: BotPlatformId;
  enabled: boolean;
  secretRef: string;
  accountId: string;
  endpoint: string;
};

export type BotAccessControlModel = {
  allowedUsers: string;
  allowedGroups: string;
  approvers: string;
  admins: string;
};

export function splitIdentityList(value: string) {
  return value.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean);
}

export function botAccessSummary(access: BotAccessControlModel) {
  return {
    users: splitIdentityList(access.allowedUsers).length,
    groups: splitIdentityList(access.allowedGroups).length,
    approvers: splitIdentityList(access.approvers).length,
    admins: splitIdentityList(access.admins).length,
  };
}

export function isSafeBotEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname));
  } catch {
    return false;
  }
}

export function botConnectionCompletion(connection: BotConnectionModel, credentialConfigured: boolean) {
  const checks = [
    Boolean(connection.accountId.trim()),
    isSafeBotEndpoint(connection.endpoint),
    Boolean(connection.secretRef.trim()),
    credentialConfigured,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
