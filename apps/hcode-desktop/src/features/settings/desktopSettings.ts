import { applyConversationWidth, type ConversationWidth } from "../appearance/conversationWidth";
import { applyZoom, snapZoom } from "../appearance/dpiScale";
import { applyFontFamilies, DEFAULT_MONO_FONT, DEFAULT_UI_FONT } from "../appearance/fontFamily";
import { normalizeStatusBarItems, type StatusBarItemId } from "../appearance/statusBarItems";
import { applyTextSize, normalizeTextSize } from "../appearance/textSize";
import { applyTheme, normalizeThemePreference, normalizeThemeStyle, type ThemePreference, type ThemeStyle } from "../appearance/theme";
import { applyThemePack } from "../appearance/themePack";
import { detectLocale, normalizeLocalePreference, type LocalePreference } from "../i18n/i18n";
import {
  comboFromKeyboardEvent,
  formatShortcutCombo,
  normalizeShortcutBindings,
  notifyShortcutsChanged,
  resolvedShortcutCombo,
  serializeShortcutCombo,
  type ShortcutBindings,
  type ShortcutCombo,
} from "../shortcuts/keyboardShortcuts";

type LegacyShortcutBindings = {
  commandPalette?: string;
  openSettings?: string;
  newThread?: string;
  refreshRuntime?: string;
  viewTranscript?: string;
  viewFiles?: string;
  viewDocs?: string;
  viewInbox?: string;
};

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
    bindings: ShortcutBindings & LegacyShortcutBindings;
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

export const desktopSettingsDefaults: DesktopUserSettings = withLegacyAliases({
  version: 2,
  general: {
    language: "system",
    defaultWorkspace: "",
    defaultShell: navigator.platform.toLowerCase().includes("win") ? "powershell" : "bash",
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
});

export function cloneDesktopSettingsDefaults(): DesktopUserSettings {
  return structuredClone(desktopSettingsDefaults);
}

export async function readDesktopSettings(): Promise<DesktopUserSettings> {
  const raw = await window.hcodeDesktop?.settingsRead?.();
  return raw ? withLegacyAliases(normalizeDesktopSettingsForRenderer(raw)) : cloneDesktopSettingsDefaults();
}

export async function writeDesktopSettings(settings: DesktopUserSettings): Promise<DesktopUserSettings> {
  const clean = stripLegacyAliases(settings);
  const raw = await window.hcodeDesktop?.settingsWrite?.(clean) ?? clean;
  const saved = withLegacyAliases(normalizeDesktopSettingsForRenderer(raw));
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
}

export function normalizeDesktopSettingsForRenderer(value: unknown): DesktopUserSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return cloneDesktopSettingsDefaults();
  const root = value as Record<string, unknown>;
  const general = record(root.general);
  const appearance = record(root.appearance);
  const keyboard = record(root.keyboard);
  const telemetry = record(root.telemetry);
  const updates = record(root.updates);
  return withLegacyAliases({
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
  });
}

export function matchesShortcut(event: KeyboardEvent, shortcut: ShortcutCombo | string | undefined): boolean {
  if (!shortcut) return false;
  const pressed = comboFromKeyboardEvent(event);
  if (!pressed) return false;
  const expected = typeof shortcut === "string" ? normalizeShortcut(shortcut) : serializeShortcutCombo(shortcut);
  return serializeShortcutCombo(pressed) === expected;
}

export function normalizeShortcut(value: string): string {
  const aliases: Record<string, string> = { cmd: "meta", command: "meta", control: "ctrl", option: "alt", esc: "Escape", comma: "," };
  const combo: ShortcutCombo = { key: "" };
  for (const part of value.split("+").map((entry) => entry.trim()).filter(Boolean)) {
    const normalized = aliases[part.toLowerCase()] ?? part;
    const lower = normalized.toLowerCase();
    if (lower === "ctrl") combo.ctrl = true;
    else if (lower === "meta") combo.meta = true;
    else if (lower === "alt") combo.alt = true;
    else if (lower === "shift") combo.shift = true;
    else combo.key = normalized.length === 1 ? normalized.toLowerCase() : normalized;
  }
  return serializeShortcutCombo(combo);
}

export function shortcutConflicts(bindings: Record<string, string>) {
  const groups = new Map<string, string[]>();
  for (const [action, shortcut] of Object.entries(bindings)) {
    const normalized = normalizeShortcut(shortcut);
    if (!normalized) continue;
    groups.set(normalized, [...(groups.get(normalized) ?? []), action]);
  }
  return [...groups.entries()].filter(([, actions]) => actions.length > 1);
}

function withLegacyAliases<T extends Omit<DesktopUserSettings, "keyboard"> & { keyboard: { bindings: ShortcutBindings } }>(settings: T): DesktopUserSettings {
  const bindings = settings.keyboard.bindings;
  const legacy: LegacyShortcutBindings = {
    commandPalette: formatShortcutCombo(resolvedShortcutCombo("commandPalette.open", bindings)),
    openSettings: formatShortcutCombo(resolvedShortcutCombo("settings.open", bindings)),
    newThread: formatShortcutCombo(resolvedShortcutCombo("app.newThread", bindings)),
    refreshRuntime: formatShortcutCombo(resolvedShortcutCombo("runtime.refresh", bindings)),
    viewTranscript: formatShortcutCombo(resolvedShortcutCombo("view.transcript", bindings)),
    viewFiles: formatShortcutCombo(resolvedShortcutCombo("view.files", bindings)),
    viewDocs: formatShortcutCombo(resolvedShortcutCombo("view.docs", bindings)),
    viewInbox: formatShortcutCombo(resolvedShortcutCombo("view.inbox", bindings)),
  };
  return { ...settings, keyboard: { bindings: { ...legacy, ...bindings } } } as DesktopUserSettings;
}

function stripLegacyAliases(settings: DesktopUserSettings): DesktopUserSettings {
  return {
    ...settings,
    keyboard: { bindings: normalizeShortcutBindings(settings.keyboard.bindings) },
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
