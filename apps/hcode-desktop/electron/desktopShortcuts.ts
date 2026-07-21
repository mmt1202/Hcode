import { app, type BrowserWindow, type Input } from "electron";
import { readDesktopSettings } from "./userConfiguration.js";

const commandMap: Record<string, string> = {
  commandPalette: "commandPalette",
  openSettings: "openSettings",
  newThread: "newThread",
  refreshRuntime: "refreshRuntime",
  viewTranscript: "view:transcript",
  viewFiles: "view:files",
  viewDocs: "view:docs",
  viewInbox: "view:inbox",
};

function normalizeShortcut(value: string) {
  const aliases: Record<string, string> = { cmd: "meta", command: "meta", control: "ctrl", option: "alt", comma: "," };
  return value.split("+").map((part) => aliases[part.trim().toLowerCase()] ?? part.trim().toLowerCase()).filter(Boolean).sort((left, right) => {
    const order = ["ctrl", "meta", "alt", "shift"];
    const leftIndex = order.indexOf(left);
    const rightIndex = order.indexOf(right);
    if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right);
    if (leftIndex === -1) return 1;
    if (rightIndex === -1) return -1;
    return leftIndex - rightIndex;
  }).join("+");
}

function shortcutFromInput(input: Input) {
  const parts: string[] = [];
  if (input.control) parts.push("ctrl");
  if (input.meta) parts.push("meta");
  if (input.alt) parts.push("alt");
  if (input.shift) parts.push("shift");
  const key = input.key.toLowerCase();
  if (!["control", "meta", "alt", "shift"].includes(key)) parts.push(key === " " ? "space" : key);
  return normalizeShortcut(parts.join("+"));
}

function attach(window: BrowserWindow) {
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    const pressed = shortcutFromInput(input);
    const bindings = readDesktopSettings().keyboard.bindings;
    const commandId = Object.entries(bindings).find(([, shortcut]) => normalizeShortcut(shortcut) === pressed)?.[0];
    const command = commandId ? commandMap[commandId] : null;
    if (!command) return;
    event.preventDefault();
    window.webContents.send("hcode:menuCommand", command);
  });
}

export function installDesktopShortcuts() {
  app.on("browser-window-created", (_event, window) => attach(window));
}
