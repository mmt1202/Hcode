import { useEffect, useState, type DependencyList } from "react";

export type ShortcutPlatform = "darwin" | "windows" | "linux";
export type ShortcutSection = "global" | "task" | "navigation" | "view";

export type ShortcutAction =
  | "app.newThread"
  | "commandPalette.open"
  | "settings.open"
  | "runtime.refresh"
  | "workspace.open"
  | "sidebar.toggle"
  | "inspector.toggle"
  | "navigation.back"
  | "navigation.forward"
  | "composer.focus"
  | "view.transcript"
  | "view.search"
  | "view.files"
  | "view.docs"
  | "view.inbox";

export type ShortcutCombo = {
  key: string;
  ctrl?: boolean;
  meta?: boolean;
  alt?: boolean;
  shift?: boolean;
};

export type ShortcutDefinition = {
  action: ShortcutAction;
  section: ShortcutSection;
  labelKey: string;
  descriptionKey: string;
  defaults: Record<ShortcutPlatform, ShortcutCombo>;
  aliases?: Partial<Record<ShortcutPlatform, ShortcutCombo[]>>;
  preventDefault?: boolean;
  allowInEditable?: boolean;
  configurable?: boolean;
  allowedKeys?: readonly string[];
};

export type ShortcutBindings = Partial<Record<ShortcutAction, ShortcutCombo>>;

type KeyboardShortcutEvent = Pick<KeyboardEvent, "key"> & Partial<Pick<KeyboardEvent, "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "target">>;

const SHORTCUTS_CHANGED_EVENT = "hcode:shortcuts-changed";

function allPlatforms(combo: ShortcutCombo): Record<ShortcutPlatform, ShortcutCombo> {
  return { darwin: combo, windows: combo, linux: combo };
}

function modCombo(key: string, extra: Omit<ShortcutCombo, "key" | "ctrl" | "meta"> = {}): Record<ShortcutPlatform, ShortcutCombo> {
  return {
    darwin: { key, meta: true, ...extra },
    windows: { key, ctrl: true, ...extra },
    linux: { key, ctrl: true, ...extra },
  };
}

const configurable = (definition: Omit<ShortcutDefinition, "configurable">): ShortcutDefinition => ({ ...definition, configurable: true });

export const SHORTCUT_DEFINITIONS: readonly ShortcutDefinition[] = [
  configurable({ action: "app.newThread", section: "task", labelKey: "shortcuts.action.newThread", descriptionKey: "shortcuts.description.newThread", defaults: modCombo("n"), preventDefault: true }),
  configurable({
    action: "commandPalette.open",
    section: "global",
    labelKey: "shortcuts.action.commandPalette",
    descriptionKey: "shortcuts.description.commandPalette",
    defaults: modCombo("p", { shift: true }),
    aliases: { darwin: [{ key: "k", meta: true }], windows: [{ key: "k", ctrl: true }], linux: [{ key: "k", ctrl: true }] },
    preventDefault: true,
    allowInEditable: true,
  }),
  configurable({ action: "settings.open", section: "global", labelKey: "shortcuts.action.settings", descriptionKey: "shortcuts.description.settings", defaults: modCombo(","), preventDefault: true }),
  configurable({ action: "runtime.refresh", section: "global", labelKey: "shortcuts.action.refreshRuntime", descriptionKey: "shortcuts.description.refreshRuntime", defaults: modCombo("r"), preventDefault: true }),
  configurable({ action: "workspace.open", section: "global", labelKey: "shortcuts.action.openWorkspace", descriptionKey: "shortcuts.description.openWorkspace", defaults: modCombo("o"), preventDefault: true }),
  configurable({ action: "sidebar.toggle", section: "view", labelKey: "shortcuts.action.toggleSidebar", descriptionKey: "shortcuts.description.toggleSidebar", defaults: modCombo("b"), preventDefault: true }),
  configurable({ action: "inspector.toggle", section: "view", labelKey: "shortcuts.action.toggleInspector", descriptionKey: "shortcuts.description.toggleInspector", defaults: modCombo("i", { shift: true }), preventDefault: true }),
  configurable({ action: "navigation.back", section: "navigation", labelKey: "shortcuts.action.back", descriptionKey: "shortcuts.description.back", defaults: allPlatforms({ key: "ArrowLeft", alt: true }), preventDefault: true, allowedKeys: ["ArrowLeft"] }),
  configurable({ action: "navigation.forward", section: "navigation", labelKey: "shortcuts.action.forward", descriptionKey: "shortcuts.description.forward", defaults: allPlatforms({ key: "ArrowRight", alt: true }), preventDefault: true, allowedKeys: ["ArrowRight"] }),
  configurable({ action: "composer.focus", section: "task", labelKey: "shortcuts.action.focusComposer", descriptionKey: "shortcuts.description.focusComposer", defaults: allPlatforms({ key: "/" }), preventDefault: true, allowedKeys: ["/", "Enter"] }),
  configurable({ action: "view.transcript", section: "view", labelKey: "shortcuts.action.viewTranscript", descriptionKey: "shortcuts.description.viewTranscript", defaults: modCombo("1"), preventDefault: true }),
  configurable({ action: "view.search", section: "view", labelKey: "shortcuts.action.viewSearch", descriptionKey: "shortcuts.description.viewSearch", defaults: modCombo("2"), preventDefault: true }),
  configurable({ action: "view.files", section: "view", labelKey: "shortcuts.action.viewFiles", descriptionKey: "shortcuts.description.viewFiles", defaults: modCombo("3"), preventDefault: true }),
  configurable({ action: "view.docs", section: "view", labelKey: "shortcuts.action.viewDocs", descriptionKey: "shortcuts.description.viewDocs", defaults: modCombo("4"), preventDefault: true }),
  configurable({ action: "view.inbox", section: "view", labelKey: "shortcuts.action.viewInbox", descriptionKey: "shortcuts.description.viewInbox", defaults: modCombo("u", { shift: true }), preventDefault: true }),
] as const;

export function detectShortcutPlatform(): ShortcutPlatform {
  if (typeof navigator === "undefined") return "linux";
  const platform = `${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`;
  if (/Mac|iPhone|iPad/i.test(platform)) return "darwin";
  if (/Win/i.test(platform)) return "windows";
  return "linux";
}

export function shortcutDefinitions(): readonly ShortcutDefinition[] {
  return SHORTCUT_DEFINITIONS;
}

export function shortcutDefinition(action: ShortcutAction): ShortcutDefinition {
  const definition = SHORTCUT_DEFINITIONS.find((item) => item.action === action);
  if (!definition) throw new Error(`unknown shortcut action: ${action}`);
  return definition;
}

export function defaultShortcutCombo(action: ShortcutAction, platform = detectShortcutPlatform()): ShortcutCombo {
  return normalizeCombo(shortcutDefinition(action).defaults[platform]);
}

export function resolvedShortcutCombo(action: ShortcutAction, bindings: ShortcutBindings, platform = detectShortcutPlatform()): ShortcutCombo {
  return normalizeCombo(bindings[action] ?? defaultShortcutCombo(action, platform));
}

export function comboFromKeyboardEvent(event: KeyboardShortcutEvent): ShortcutCombo | null {
  if (isModifierKey(event.key)) return null;
  return normalizeCombo({ key: event.key, ctrl: Boolean(event.ctrlKey), meta: Boolean(event.metaKey), alt: Boolean(event.altKey), shift: Boolean(event.shiftKey) });
}

export function matchesShortcut(event: KeyboardShortcutEvent, action: ShortcutAction, bindings: ShortcutBindings, platform = detectShortcutPlatform()): boolean {
  const combo = comboFromKeyboardEvent(event);
  if (!combo) return false;
  if (sameCombo(combo, resolvedShortcutCombo(action, bindings, platform))) return true;
  if (bindings[action]) return false;
  return shortcutDefinition(action).aliases?.[platform]?.some((alias) => sameCombo(combo, alias)) ?? false;
}

export function shortcutConflict(action: ShortcutAction, combo: ShortcutCombo, bindings: ShortcutBindings, platform = detectShortcutPlatform()): ShortcutDefinition | null {
  return SHORTCUT_DEFINITIONS.find((definition) => definition.action !== action && sameCombo(resolvedShortcutCombo(definition.action, bindings, platform), combo)) ?? null;
}

export function shortcutConflicts(bindings: ShortcutBindings, platform = detectShortcutPlatform()) {
  const groups = new Map<string, ShortcutAction[]>();
  for (const definition of SHORTCUT_DEFINITIONS) {
    const serialized = serializeShortcutCombo(resolvedShortcutCombo(definition.action, bindings, platform));
    groups.set(serialized, [...(groups.get(serialized) ?? []), definition.action]);
  }
  return [...groups.entries()]
    .filter(([, actions]) => actions.length > 1)
    .map(([serialized, actions]) => ({ combo: parseShortcutString(serialized), actions }));
}

export function shortcutAcceptsCombo(action: ShortcutAction, combo: ShortcutCombo): boolean {
  const definition = shortcutDefinition(action);
  if (definition.configurable === false) return false;
  const allowedKeys = definition.allowedKeys;
  if (!allowedKeys?.length) return Boolean(normalizeCombo(combo).key);
  const key = normalizeCombo(combo).key;
  return allowedKeys.some((allowed) => normalizeKey(allowed) === key);
}

export function formatShortcutCombo(combo: ShortcutCombo, platform = detectShortcutPlatform()): string {
  return formatShortcutComboParts(combo, platform).join(platform === "darwin" ? "" : "+");
}

export function formatShortcutComboParts(combo: ShortcutCombo, platform = detectShortcutPlatform()): string[] {
  const normalized = normalizeCombo(combo);
  const parts: string[] = [];
  if (platform === "darwin") {
    if (normalized.meta) parts.push("⌘");
    if (normalized.ctrl) parts.push("⌃");
    if (normalized.alt) parts.push("⌥");
    if (normalized.shift) parts.push("⇧");
  } else {
    if (normalized.ctrl) parts.push("Ctrl");
    if (normalized.meta) parts.push("Meta");
    if (normalized.alt) parts.push("Alt");
    if (normalized.shift) parts.push("Shift");
  }
  parts.push(displayKey(normalized.key));
  return parts;
}

export function parseShortcutString(value: string): ShortcutCombo {
  const combo: ShortcutCombo = { key: "" };
  for (const part of value.split("+").map((item) => item.trim()).filter(Boolean)) {
    const lower = part.toLowerCase();
    if (lower === "ctrl" || lower === "control") combo.ctrl = true;
    else if (lower === "meta" || lower === "cmd" || lower === "command") combo.meta = true;
    else if (lower === "alt" || lower === "option") combo.alt = true;
    else if (lower === "shift") combo.shift = true;
    else combo.key = normalizeKey(part);
  }
  return normalizeCombo(combo);
}

export function serializeShortcutCombo(combo: ShortcutCombo): string {
  const normalized = normalizeCombo(combo);
  const parts: string[] = [];
  if (normalized.ctrl) parts.push("ctrl");
  if (normalized.meta) parts.push("meta");
  if (normalized.alt) parts.push("alt");
  if (normalized.shift) parts.push("shift");
  if (normalized.key) parts.push(normalized.key);
  return parts.join("+");
}

export function normalizeShortcutBindings(value: unknown): ShortcutBindings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const output: ShortcutBindings = {};
  for (const definition of SHORTCUT_DEFINITIONS) {
    if (definition.configurable === false) continue;
    const raw = source[definition.action] ?? legacyBinding(source, definition.action);
    const combo = typeof raw === "string" ? parseShortcutString(raw) : raw && typeof raw === "object" && !Array.isArray(raw) ? normalizeCombo(raw as ShortcutCombo) : null;
    if (combo?.key) output[definition.action] = combo;
  }
  return output;
}

export function notifyShortcutsChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(SHORTCUTS_CHANGED_EVENT));
}

export function onShortcutsChanged(callback: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const listener = () => callback();
  window.addEventListener(SHORTCUTS_CHANGED_EVENT, listener);
  window.addEventListener("hcode:desktop-settings", listener);
  return () => {
    window.removeEventListener(SHORTCUTS_CHANGED_EVENT, listener);
    window.removeEventListener("hcode:desktop-settings", listener);
  };
}

export function useShortcutComboLabel(action: ShortcutAction, bindings: ShortcutBindings): string {
  const [, setRevision] = useState(0);
  useEffect(() => onShortcutsChanged(() => setRevision((value) => value + 1)), []);
  return formatShortcutCombo(resolvedShortcutCombo(action, bindings));
}

export function useGlobalShortcut(action: ShortcutAction, bindings: ShortcutBindings, handler: (event: KeyboardEvent) => void, deps: DependencyList = [], enabled = true): void {
  const definition = shortcutDefinition(action);
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (isShortcutRecorderTarget(event.target)) return;
      if (!definition.allowInEditable && isEditableTarget(event.target)) return;
      if (!matchesShortcut(event, action, bindings)) return;
      if (definition.preventDefault !== false) event.preventDefault();
      handler(event);
    };
    document.addEventListener("keydown", onKey, { capture: true });
    return () => document.removeEventListener("keydown", onKey, { capture: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action, enabled, bindings, handler, ...deps]);
}

function legacyBinding(value: Record<string, unknown>, action: ShortcutAction): unknown {
  const aliases: Partial<Record<ShortcutAction, string>> = {
    "commandPalette.open": "commandPalette",
    "settings.open": "openSettings",
    "app.newThread": "newThread",
    "runtime.refresh": "refreshRuntime",
    "view.transcript": "viewTranscript",
    "view.files": "viewFiles",
    "view.docs": "viewDocs",
    "view.inbox": "viewInbox",
  };
  const alias = aliases[action];
  return alias ? value[alias] : undefined;
}

function normalizeCombo(combo: ShortcutCombo): ShortcutCombo {
  return {
    key: normalizeKey(combo.key),
    ctrl: Boolean(combo.ctrl),
    meta: Boolean(combo.meta),
    alt: Boolean(combo.alt),
    shift: Boolean(combo.shift),
  };
}

function normalizeKey(value: string): string {
  const key = value.trim();
  if (key === " ") return "space";
  if (key.length === 1) return key.toLowerCase();
  return key.toLowerCase() === "spacebar" ? "space" : key;
}

function sameCombo(left: ShortcutCombo, right: ShortcutCombo): boolean {
  const a = normalizeCombo(left);
  const b = normalizeCombo(right);
  return a.key === b.key && a.ctrl === b.ctrl && a.meta === b.meta && a.alt === b.alt && a.shift === b.shift;
}

function displayKey(key: string): string {
  const lower = key.toLowerCase();
  if (lower === "arrowleft") return "←";
  if (lower === "arrowright") return "→";
  if (lower === "arrowup") return "↑";
  if (lower === "arrowdown") return "↓";
  if (lower === "escape") return "Esc";
  if (lower === "enter") return "Enter";
  if (lower === "space") return "Space";
  return key.length === 1 ? key.toUpperCase() : key;
}

function isModifierKey(key: string): boolean {
  return ["Control", "Meta", "Alt", "Shift"].includes(key);
}

function isEditableTarget(target: EventTarget | null | undefined): boolean {
  const element = target instanceof Element ? target : null;
  return Boolean(element?.closest("input, textarea, select, [contenteditable='true']"));
}

function isShortcutRecorderTarget(target: EventTarget | null | undefined): boolean {
  const element = target instanceof Element ? target : null;
  return Boolean(element?.closest("[data-shortcut-recorder='true']"));
}
