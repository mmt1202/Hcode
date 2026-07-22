export type DesktopUserSettings = {
  version: 1;
  general: {
    language: "zh-CN" | "en-US";
    defaultWorkspace: string;
    defaultShell: string;
    launchAtLogin: boolean;
    openLastWorkspace: boolean;
    approvalPolicy: "untrusted" | "on-request" | "never";
    sandboxMode: "read-only" | "workspace-write" | "danger-full-access";
    webSearch: "disabled" | "cached" | "indexed" | "live";
  };
  appearance: {
    theme: "system" | "light" | "dark";
    density: "comfortable" | "compact";
    fontFamily: string;
    monoFontFamily: string;
    fontSize: number;
    zoom: number;
    showStatusBar: boolean;
    statusBarItems: string[];
  };
  keyboard: {
    bindings: Record<string, string>;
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
  version: 1,
  general: {
    language: "zh-CN",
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
    density: "comfortable",
    fontFamily: "Aptos, Segoe UI Variable, Microsoft YaHei UI, sans-serif",
    monoFontFamily: "Cascadia Code, SFMono-Regular, Consolas, monospace",
    fontSize: 14,
    zoom: 1,
    showStatusBar: true,
    statusBarItems: ["runtime", "provider", "workspace", "usage"],
  },
  keyboard: {
    bindings: {
      commandPalette: "Ctrl+Shift+P",
      openSettings: "Ctrl+,",
      newThread: "Ctrl+N",
      refreshRuntime: "Ctrl+R",
      viewTranscript: "Ctrl+1",
      viewFiles: "Ctrl+3",
      viewDocs: "Ctrl+4",
      viewInbox: "Ctrl+Shift+I",
    },
  },
  telemetry: { enabled: false, errorReports: false, performance: false, usage: false },
  updates: { channel: "stable", manifestUrl: "", autoCheck: true, autoDownload: false },
};

export const keyboardCommands = [
  { id: "commandPalette", label: "打开命令面板" },
  { id: "openSettings", label: "打开设置" },
  { id: "newThread", label: "新建任务" },
  { id: "refreshRuntime", label: "刷新 Runtime" },
  { id: "viewTranscript", label: "打开对话" },
  { id: "viewFiles", label: "打开文件" },
  { id: "viewDocs", label: "打开文档" },
  { id: "viewInbox", label: "打开通知" },
] as const;

function cloneDefaults() {
  return JSON.parse(JSON.stringify(desktopSettingsDefaults)) as DesktopUserSettings;
}

export async function readDesktopSettings() {
  return await window.hcodeDesktop?.settingsRead?.() ?? cloneDefaults();
}

export async function writeDesktopSettings(settings: DesktopUserSettings) {
  const saved = await window.hcodeDesktop?.settingsWrite?.(settings) ?? settings;
  applyDesktopSettings(saved);
  window.dispatchEvent(new CustomEvent("hcode:desktop-settings", { detail: saved }));
  return saved;
}

export function applyDesktopSettings(settings: DesktopUserSettings) {
  const root = document.documentElement;
  root.lang = settings.general.language;
  root.dataset.hcodeTheme = settings.appearance.theme;
  root.dataset.hcodeDensity = settings.appearance.density;
  root.dataset.hcodeStatusBar = settings.appearance.showStatusBar ? "visible" : "hidden";
  root.style.setProperty("--hcode-ui-font", settings.appearance.fontFamily);
  root.style.setProperty("--hcode-mono-font", settings.appearance.monoFontFamily);
  root.style.setProperty("--hcode-base-font-size", `${settings.appearance.fontSize}px`);
  root.style.setProperty("--font-sans", settings.appearance.fontFamily);
  root.style.setProperty("--font-mono", settings.appearance.monoFontFamily);
  root.style.colorScheme = settings.appearance.theme === "system" ? "" : settings.appearance.theme;
  const bodyStyle = document.body.style as CSSStyleDeclaration & { zoom?: string };
  bodyStyle.zoom = String(settings.appearance.zoom);
  document.body.style.fontFamily = "var(--font-sans)";
  document.body.style.fontSize = `${settings.appearance.fontSize}px`;
}

export function normalizeShortcut(value: string) {
  const aliases: Record<string, string> = {
    cmd: "meta",
    command: "meta",
    control: "ctrl",
    option: "alt",
    esc: "escape",
    comma: ",",
  };
  return value
    .split("+")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .map((part) => aliases[part] ?? part)
    .sort((left, right) => {
      const order = ["ctrl", "meta", "alt", "shift"];
      const leftIndex = order.indexOf(left);
      const rightIndex = order.indexOf(right);
      if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right);
      if (leftIndex === -1) return 1;
      if (rightIndex === -1) return -1;
      return leftIndex - rightIndex;
    })
    .join("+");
}

export function shortcutFromKeyboardEvent(event: KeyboardEvent) {
  const parts: string[] = [];
  if (event.ctrlKey) parts.push("ctrl");
  if (event.metaKey) parts.push("meta");
  if (event.altKey) parts.push("alt");
  if (event.shiftKey) parts.push("shift");
  const key = event.key.toLowerCase();
  if (!["control", "meta", "alt", "shift"].includes(key)) parts.push(key === " " ? "space" : key);
  return normalizeShortcut(parts.join("+"));
}

export function matchesShortcut(event: KeyboardEvent, shortcut: string) {
  return Boolean(shortcut.trim()) && shortcutFromKeyboardEvent(event) === normalizeShortcut(shortcut);
}

export function shortcutConflicts(bindings: Record<string, string>) {
  const byShortcut = new Map<string, string[]>();
  for (const [command, binding] of Object.entries(bindings)) {
    const normalized = normalizeShortcut(binding);
    if (!normalized) continue;
    byShortcut.set(normalized, [...(byShortcut.get(normalized) ?? []), command]);
  }
  return [...byShortcut.entries()].filter(([, commands]) => commands.length > 1);
}
