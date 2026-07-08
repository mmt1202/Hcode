import type { ThreadState } from "../features/threads/threadTypes";

export const seedThread: ThreadState = {
  items: [
    {
      createdAt: 1,
      id: "u1",
      text: "分析这个 Harmony 项目的构建失败原因。",
      type: "userMessage",
    },
    {
      createdAt: 2,
      id: "a1",
      text: "我会先读取项目结构、hvigor 配置和最近的构建日志，然后给出可执行的修复路径。",
      type: "agentMessage",
    },
    {
      command: "rg --files -g module.json5 -g hvigorfile.ts",
      createdAt: 3,
      id: "c1",
      output: "entry/src/main/module.json5\nhvigorfile.ts\nohpkg.json5",
      status: "completed",
      type: "commandExecution",
    },
    {
      createdAt: 4,
      description: "需要读取 workspace 内的 hvigor 配置和 ohpm 依赖文件。",
      id: "ap1",
      status: "pending",
      title: "读取 Harmony 构建配置",
      type: "approvalRequest",
    },
    {
      createdAt: 5,
      filePath: "entry/src/main/ets/pages/Index.ets",
      hunks: [
        "@@ -18,7 +18,7 @@",
        "-  private message = 'Hello';",
        "+  private message = 'HCode';",
      ],
      id: "d1",
      type: "diff",
    },
  ],
  threadId: "hcode-seed-thread",
  title: "Harmony 项目诊断",
  usage: {
    cacheReadTokens: 8200,
    cacheWriteTokens: 600,
    completionTokens: 2300,
    contextWindow: 128000,
    promptTokens: 14200,
    reasoningTokens: 1800,
    totalCostUsd: 0.18,
  },
};
