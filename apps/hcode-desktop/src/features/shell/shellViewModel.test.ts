import { describe, expect, it } from "vitest";

import { createRuntimeFixture } from "../../test/runtimeFixture";
import { createShellViewModel } from "./shellViewModel";

describe("createShellViewModel", () => {
  it("maps the idle runtime into stable product-facing shell state", () => {
    const runtime = createRuntimeFixture();

    expect(createShellViewModel(runtime)).toEqual({
      connection: { kind: "connected", label: "已连接" },
      currentTask: null,
      harmonyToolchainState: "unknown",
      isTaskRunning: false,
      modelLabel: "未配置 Provider",
      pendingApprovalCount: 0,
      workspaceRoot: "D:/Hcode",
    });
  });

  it("prioritizes selected task state and exposes real capability signals", () => {
    const runtime = createRuntimeFixture();
    runtime.selectedThread = {
      activeTurnId: "turn-7",
      cwd: "D:/HarmonyProject",
      items: [],
      modelProvider: "hcode:harmony",
      threadId: "thread-7",
      title: "迁移 Harmony 页面",
      usage: {
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        completionTokens: 0,
        contextWindow: 128_000,
        promptTokens: 0,
        reasoningTokens: 0,
        totalCostUsd: 0,
      },
    };
    runtime.pendingApprovals = [
      {
        description: "允许执行构建命令",
        error: null,
        id: "approval-1",
        itemId: null,
        kind: "command",
        method: "command/exec",
        payload: {},
        requestId: "request-1",
        status: "pending",
        threadId: "thread-7",
        title: "执行 hvigorw",
        turnId: "turn-7",
      },
    ];
    runtime.hcodeSettings = {
      appServerVersion: "1.0.0",
      botConfigExists: false,
      botConnectionCount: 0,
      providerConfigExists: true,
      providerCount: 1,
      secretCount: 1,
      toolchainReports: [
        { candidateCommands: ["hvigorw"], status: "available", tool: "hvigor" },
        { candidateCommands: ["hdc"], status: "missing", tool: "hdc" },
      ],
      toolchainSummary: "1/2 tools available",
      toolchainWorkspaceRoot: "D:/FallbackWorkspace",
    };

    expect(createShellViewModel(runtime)).toEqual({
      connection: { kind: "connected", label: "已连接" },
      currentTask: { id: "thread-7", title: "迁移 Harmony 页面" },
      harmonyToolchainState: "available",
      isTaskRunning: true,
      modelLabel: "hcode:harmony",
      pendingApprovalCount: 1,
      workspaceRoot: "D:/HarmonyProject",
    });
  });

  it("translates protocol errors into a concise connection label", () => {
    const runtime = createRuntimeFixture();
    runtime.connection.status = "error";

    expect(createShellViewModel(runtime).connection).toEqual({
      kind: "error",
      label: "连接异常",
    });
  });
});
