import { app, type BrowserWindow, type Input } from "electron";
import { readDesktopSettings, type ShortcutCombo } from "./userConfiguration.js";

const commandMap: Record<string, string> = {
  "commandPalette.open": "commandPalette",
  "settings.open": "openSettings",
  "app.newThread": "newThread",
  "runtime.refresh": "refreshRuntime",
  "view.transcript": "view:transcript",
  "view.search": "view:search",
  "view.files": "view:files",
  "view.docs": "view:docs",
  "view.inbox": "view:inbox",
};

const defaults: Record<string, ShortcutCombo> = {
  "commandPalette.open": process.platform === "darwin" ? { key: "p", meta: true, shift: true } : { key: "p", ctrl: true, shift: true },
  "settings.open": process.platform === "darwin" ? { key: ",", meta: true } : { key: ",", ctrl: true },
  "app.newThread": process.platform === "darwin" ? { key: "n", meta: true } : { key: "n", ctrl: true },
  "runtime.refresh": process.platform === "darwin" ? { key: "r", meta: true } : { key: "r", ctrl: true },
  "view.transcript": process.platform === "darwin" ? { key: "1", meta: true } : { key: "1", ctrl: true },
  "view.search": process.platform === "darwin" ? { key: "2", meta: true } : { key: "2", ctrl: true },
  "view.files": process.platform === "darwin" ? { key: "3", meta: true } : { key: "3", ctrl: true },
  "view.docs": process.platform === "darwin" ? { key: "4", meta: true } : { key: "4", ctrl: true },
  "view.inbox": process.platform === "darwin" ? { key: "i", meta: true, shift: true } : { key: "i", ctrl: true, shift: true },
};

function normalizeKey(value: string) {
  if (value === " ") return "Space";
  if (value.toLowerCase() === "space") return "Space";
  if (value.length === 1) return value.toLowerCase();
  return value;
}

function comboFromInput(input: Input): ShortcutCombo {
  return {
    key: normalizeKey(input.key),
    ctrl: input.control,
    meta: input.meta,
    alt: input.alt,
    shift: input.shift,
  };
}

function sameCombo(left: ShortcutCombo, right: ShortcutCombo) {
  return normalizeKey(left.key) === normalizeKey(right.key)
    && Boolean(left.ctrl) === Boolean(right.ctrl)
    && Boolean(left.meta) === Boolean(right.meta)
    && Boolean(left.alt) === Boolean(right.alt)
    && Boolean(left.shift) === Boolean(right.shift);
}

function attach(window: BrowserWindow) {
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    const pressed = comboFromInput(input);
    const bindings = readDesktopSettings().keyboard.bindings;
    const action = Object.keys(commandMap).find((candidate) => sameCombo(pressed, bindings[candidate] ?? defaults[candidate]));
    const command = action ? commandMap[action] : null;
    if (!command) return;
    event.preventDefault();
    window.webContents.send("hcode:menuCommand", command);
  });
}

export function installDesktopShortcuts() {
  app.on("browser-window-created", (_event, window) => attach(window));
}
