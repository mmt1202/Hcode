export interface DesktopAppServerPolicyInput {
  configuredWsUrl: string | null;
  manageOverride: string | undefined;
}

export interface DesktopAppServerPolicy {
  manage: boolean;
  reuseConfiguredServer: boolean;
  wsUrl: string | null;
}

export function resolveDesktopAppServerPolicy({
  configuredWsUrl,
  manageOverride,
}: DesktopAppServerPolicyInput): DesktopAppServerPolicy {
  const manage = manageOverride === undefined
    ? configuredWsUrl === null
    : manageOverride !== "0";

  return {
    manage,
    reuseConfiguredServer: configuredWsUrl !== null && !manage,
    wsUrl: configuredWsUrl,
  };
}
