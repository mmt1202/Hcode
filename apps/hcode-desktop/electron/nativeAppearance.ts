import { BrowserWindow, ipcMain, nativeTheme } from "electron";

export type NativeAppearanceRequest = {
  backgroundColor: string;
  themeSource: "system" | "light" | "dark";
};

function normalizeBackgroundColor(value: unknown): string {
  if (typeof value !== "string") return "#17191c";
  const color = value.trim();
  return /^#[0-9a-f]{6}$/i.test(color) ? color : "#17191c";
}

function normalizeThemeSource(value: unknown): NativeAppearanceRequest["themeSource"] {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function installNativeAppearanceIpc(): void {
  ipcMain.removeHandler("hcode:appearance:apply");
  ipcMain.handle("hcode:appearance:apply", (_event, request: Partial<NativeAppearanceRequest> | undefined) => {
    const themeSource = normalizeThemeSource(request?.themeSource);
    const backgroundColor = normalizeBackgroundColor(request?.backgroundColor);
    nativeTheme.themeSource = themeSource;
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) window.setBackgroundColor(backgroundColor);
    }
    return {
      backgroundColor,
      shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
      themeSource,
    };
  });
}
