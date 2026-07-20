export function resolveDesktopAppServerPolicy({ configuredWsUrl, manageOverride, }) {
    const manage = manageOverride === undefined
        ? configuredWsUrl === null
        : manageOverride !== "0";
    return {
        manage,
        reuseConfiguredServer: configuredWsUrl !== null && !manage,
        wsUrl: configuredWsUrl,
    };
}
