import { describe, expect, it } from "vitest";
import {
  executionModeTurnOverrides,
  isExecutionModeDowngrade,
} from "./executionModeRuntime";

describe("executionModeTurnOverrides", () => {
  it("maps read-only to untrusted approval and a network-disabled read-only sandbox", () => {
    expect(executionModeTurnOverrides("readOnly", "C:\\work\\app")).toEqual({
      approvalPolicy: "untrusted",
      sandboxPolicy: {
        type: "readOnly",
        networkAccess: false,
      },
    });
  });

  it("maps ask mode to workspace-write with on-request approval", () => {
    expect(executionModeTurnOverrides("ask", "C:\\work\\app")).toEqual({
      approvalPolicy: "on-request",
      sandboxPolicy: {
        type: "workspaceWrite",
        writableRoots: ["C:\\work\\app"],
        networkAccess: false,
        excludeTmpdirEnvVar: false,
        excludeSlashTmp: false,
      },
    });
  });

  it("maps auto mode to workspace-write with automatic approval", () => {
    expect(executionModeTurnOverrides("auto", "/workspace")).toEqual({
      approvalPolicy: "never",
      sandboxPolicy: {
        type: "workspaceWrite",
        writableRoots: ["/workspace"],
        networkAccess: false,
        excludeTmpdirEnvVar: false,
        excludeSlashTmp: false,
      },
    });
  });

  it("maps full access to danger-full-access with automatic approval", () => {
    expect(executionModeTurnOverrides("full", "/workspace")).toEqual({
      approvalPolicy: "never",
      sandboxPolicy: {
        type: "dangerFullAccess",
      },
    });
  });
});

describe("isExecutionModeDowngrade", () => {
  it("detects permission reductions", () => {
    expect(isExecutionModeDowngrade("full", "ask")).toBe(true);
    expect(isExecutionModeDowngrade("auto", "readOnly")).toBe(true);
  });

  it("does not treat equal or broader modes as downgrades", () => {
    expect(isExecutionModeDowngrade("ask", "ask")).toBe(false);
    expect(isExecutionModeDowngrade("ask", "auto")).toBe(false);
  });
});
