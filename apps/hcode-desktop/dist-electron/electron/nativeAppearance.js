import { BrowserWindow, ipcMain, nativeTheme } from "electron";
function normalizeBackgroundColor(value) {
    if (typeof value !== "string")
        return "#17191c";
    const color = value.trim();
    return /^#[0-9a-f]{6}$/i.test(color) ? color : "#17191c";
}
function normalizeThemeSource(value) {
    return value === "light" || value === "dark" || value === "system" ? value : "system";
}
export function installNativeAppearanceIpc() {
    ipcMain.removeHandler("hcode:appearance:apply");
    ipcMain.handle("hcode:appearance:apply", (_event, request) => {
        const themeSource = normalizeThemeSource(request?.themeSource);
        const backgroundColor = normalizeBackgroundColor(request?.backgroundColor);
        nativeTheme.themeSource = themeSource;
        for (const window of BrowserWindow.getAllWindows()) {
            if (!window.isDestroyed())
                window.setBackgroundColor(backgroundColor);
        }
        return {
            backgroundColor,
            shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
            themeSource,
        };
    });
}
