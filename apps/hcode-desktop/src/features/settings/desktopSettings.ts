import { applyConversationWidth, type ConversationWidth } from "../appearance/conversationWidth";
import { applyZoom, snapZoom } from "../appearance/dpiScale";
import { applyFontFamilies, DEFAULT_MONO_FONT, DEFAULT_UI_FONT } from "../appearance/fontFamily";
import { normalizeStatusBarItems, type StatusBarItemId } from "../appearance/statusBarItems";
import { applyTextSize, normalizeTextSize } from "../appearance/textSize";
import { applyTheme, normalizeThemePreference, normalizeThemeStyle, type ThemePreference, type ThemeStyle } from "../appearance/theme";
import { applyThemePack } from "../appearance/themePack";
import { detectLocale, normalizeLocalePreference, type LocalePreference } from "../i18n/i18n";
import { normalizeShortcutBindings, notifyShortcutsChanged, type ShortcutBindings } from "../shortcuts/keyboardShortcuts";

export type DesktopUserSettings = {
  version: 2;
  general: {
    language: LocalePreference;
    defaultWorkspace: string;
    defaultShell: string;
    launchAtLogin: boolean;
    openLastWorkspace: boolean;
    approvalPolicy: "untrusted" | "on-request" | "never";
    sandboxMode: "read-only" | "workspace-write" | "danger-full-access";
    webSearch: "disabled" | "cached" | "indexed" | "live";
  };
  appearance: {
    theme: ThemePreference;
    themeStyle: ThemeStyle;
    density: "comfortable" | "compact";
    fontFamily: string;
    monoFontFamily: string;
    fontSize: number;
    zoom: number;
    conversationWidth: ConversationWidth;
    showStatusBar: boolean;
    statusBarItems: StatusBarItemId[];
  };
  keyboard: {
    bindings: ShortcutBindings;
  };
  telemetry: {
    enabled: boolean;
    errorReports: boolean;
    performance: boolean;
    usage: boolean;
  };
  updates: {
    channel: "stable" | "beta" | "canary";
    manifestUrl: string;
    autoCheck: boolean;
    autoDownload: boolean;
  };
};

export type UpdateArtifact = {
  name: string;
  url: string;
  sha512: string;
  size: number | null;
};

export type UpdateCheckResult = {
  status: "available" | "current" | "not-configured";
  currentVersion: string;
  latestVersion: string | null;
  channel: DesktopUserSettings["updates"]["channel"];
  releaseDate: string | null;
  releaseNotes: string | null;
  manifestUrl: string | null;
  artifact: UpdateArtifact | null;
};

export const desktopSettingsDefaults: DesktopUserSettings = {
  version: 2,
  general: {
    language: "system",
    defaultWorkspace: "",
    defaultShell: typeof navigator !== "undefined" && navigator.platform.toLowerCase().includes("win") ? "powershell" : "bash",
    launchAtLogin: false,
    openLastWorkspace: true,
    approvalPolicy: "on-request",
    sandboxMode: "workspace-write",
    webSearch: "live",
  },
  appearance: {
    theme: "system",
    themeStyle: "graphite",
    density: "comfortable",
    fontFamily: DEFAULT_UI_FONT,
    monoFontFamily: DEFAULT_MONO_FONT,
    fontSize: 14,
    zoom: 1,
    conversationWidth: "comfortable",
    showStatusBar: true,
    statusBarItems: ["runtime", "provider", "workspace", "usage"],
  },
  keyboard: { bindings: {} },
  telemetry: { enabled: false, errorReports: false, performance: false, usage: false },
  updates: { channel: "stable", manifestUrl: "", autoCheck: true, autoDownload: false },
};

export function cloneDesktopSettingsDefaults(): DesktopUserSettings {
  return structuredClone(desktopSettingsDefaults);
}

export async function readDesktopSettings(): Promise<DesktopUserSettings> {
  const raw = await window.hcodeDesktop?.settingsRead?.();
  return raw ? normalizeDesktopSettingsForRenderer(raw) : cloneDesktopSettingsDefaults();
}

export async function writeDesktopSettings(settings: DesktopUserSettings): Promise<DesktopUserSettings> {
  const clean = normalizeDesktopSettingsForRenderer(settings);
  const raw = await window.hcodeDesktop?.settingsWrite?.(clean) ?? clean;
  const saved = normalizeDesktopSettingsForRenderer(raw);
  applyDesktopSettings(saved);
  window.dispatchEvent(new CustomEvent("hcode:desktop-settings", { detail: saved }));
  notifyShortcutsChanged();
  return saved;
}

export function applyDesktopSettings(settings: DesktopUserSettings): void {
  const root = document.documentElement;
  const languagePreference = normalizeLocalePreference(settings.general.language);
  root.lang = detectLocale(languagePreference);
  root.dataset.hcodeDensity = settings.appearance.density;
  root.dataset.hcodeStatusBar = settings.appearance.showStatusBar ? "visible" : "hidden";
  const theme = normalizeThemePreference(settings.appearance.theme);
  const style = normalizeThemeStyle(settings.appearance.themeStyle);
  const resolved = applyTheme(theme, style);
  applyThemePack(style, resolved);
  applyFontFamilies(settings.appearance.fontFamily, settings.appearance.monoFontFamily);
  applyTextSize(settings.appearance.fontSize);
  applyZoom(settings.appearance.zoom);
  applyConversationWidth(settings.appearance.conversationWidth);
  document.body.style.fontFamily = "var(--font-sans)";
  const backgroundColor = getComputedStyle(root).getPropertyValue("--surface-canvas").trim() || (resolved === "dark" ? "#17191c" : "#f6f7f8");
  void window.hcodeDesktop?.applyNativeAppearance?.({ backgroundColor, themeSource: theme });
}

export function normalizeDesktopSettingsForRenderer(value: unknown): DesktopUserSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return cloneDesktopSettingsDefaults();
  const root = value as Record<string, unknown>;
  const general = record(root.general);
  const appearance = record(root.appearance);
  const keyboard = record(root.keyboard);
  const telemetry = record(root.telemetry);
  const updates = record(root.updates);
  return {
    version: 2,
    general: {
      language: normalizeLocalePreference(general.language),
      defaultWorkspace: stringValue(general.defaultWorkspace, "", 4096),
      defaultShell: stringValue(general.defaultShell, desktopSettingsDefaults.general.defaultShell, 256),
      launchAtLogin: booleanValue(general.launchAtLogin, false),
      openLastWorkspace: booleanValue(general.openLastWorkspace, true),
      approvalPolicy: enumValue(general.approvalPolicy, ["untrusted", "on-request", "never"] as const, "on-request"),
      sandboxMode: enumValue(general.sandboxMode, ["read-only", "workspace-write", "danger-full-access"] as const, "workspace-write"),
      webSearch: enumValue(general.webSearch, ["disabled", "cached", "indexed", "live"] as const, "live"),
    },
    appearance: {
      theme: normalizeThemePreference(appearance.theme),
      themeStyle: normalizeThemeStyle(appearance.themeStyle),
      density: enumValue(appearance.density, ["comfortable", "compact"] as const, "comfortable"),
      fontFamily: stringValue(appearance.fontFamily, DEFAULT_UI_FONT, 256),
      monoFontFamily: stringValue(appearance.monoFontFamily, DEFAULT_MONO_FONT, 256),
      fontSize: normalizeTextSize(appearance.fontSize),
      zoom: snapZoom(appearance.zoom),
      conversationWidth: enumValue(appearance.conversationWidth, ["compact", "comfortable", "wide"] as const, "comfortable"),
      showStatusBar: booleanValue(appearance.showStatusBar, true),
      statusBarItems: normalizeStatusBarItems(appearance.statusBarItems),
    },
    keyboard: { bindings: normalizeShortcutBindings(keyboard.bindings) },
    telemetry: {
      enabled: booleanValue(telemetry.enabled, false),
      errorReports: booleanValue(telemetry.errorReports, false),
      performance: booleanValue(telemetry.performance, false),
      usage: booleanValue(telemetry.usage, false),
    },
    updates: {
      channel: enumValue(updates.channel, ["stable", "beta", "canary"] as const, "stable"),
      manifestUrl: stringValue(updates.manifestUrl, "", 4096),
      autoCheck: booleanValue(updates.autoCheck, true),
      autoDownload: booleanValue(updates.autoDownload, false),
    },
  };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringValue(value: unknown, fallback: string, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : fallback;
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function enumValue<T extends string>(value: unknown, values: readonly T[], fallback: T): T {
  return typeof value === "string" && values.includes(value as T) ? value as T : fallback;
}
