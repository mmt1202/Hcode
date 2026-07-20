import { describe, expect, it } from "vitest";

import { deriveComposerAction } from "./composerAction";

describe("deriveComposerAction", () => {
  it.each([
    [
      { activeTurnId: null, hasContent: true, sending: false },
      { disabled: false, kind: "send", label: "发送" },
    ],
    [
      { activeTurnId: "turn-1", hasContent: true, sending: false },
      { disabled: false, kind: "steer", label: "追加要求" },
    ],
    [
      { activeTurnId: "turn-1", hasContent: false, sending: false },
      { disabled: false, kind: "stop", label: "停止任务" },
    ],
    [
      { activeTurnId: null, hasContent: false, sending: false },
      { disabled: true, kind: "send", label: "发送" },
    ],
    [
      { activeTurnId: "turn-1", hasContent: true, sending: true },
      { disabled: true, kind: "steer", label: "正在追加" },
    ],
  ] as const)("maps %o", (input, expected) => {
    expect(deriveComposerAction(input)).toEqual(expected);
  });
});
