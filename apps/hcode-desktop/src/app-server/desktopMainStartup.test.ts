import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("desktop app-server startup", () => {
  it("installs the WebSocket header policy after the managed URL is resolved", () => {
    const source = readFileSync(resolve(process.cwd(), "electron/main.ts"), "utf8");
    const readyBlock = source.slice(source.indexOf("app.whenReady().then"));

    expect(readyBlock.indexOf("await startAppServer();"))
      .toBeLessThan(readyBlock.indexOf("installAppServerWebSocketHeaderPolicy();"));
  });
});
