import type { AppServerRuntimeController } from "../app-server/runtimeTypes";

export function createRuntimeFixture(): AppServerRuntimeController {
  return {
    config: null,
    connection: {
      codexHome: "D:/Hcode/.codex-test",
      errorMessage: null,
      platformOs: "windows",
      status: "connected",
      url: "ws://127.0.0.1:4222",
      userAgent: "hcode-test",
    },
    docsSummary: null,
    errors: {},
    botConfig: null,
    hcodeSettings: null,
    lastActionError: null,
    mcpServers: null,
    pendingApprovals: [],
    plugins: null,
    providerConfig: null,
    providerDefaults: null,
    secrets: null,
    answerApproval() {
      return undefined;
    },
    refresh() {
      return undefined;
    },
    async saveBotConfig() {
      return { connectionCount: 1, issues: [], valid: true };
    },
    async saveProviderConfig() {
      return { issues: [], providerCount: 1, valid: true };
    },
    async selectThread() {
      return undefined;
    },
    async sendMessage() {
      return undefined;
    },
    selectedThread: null,
    selectedThreadId: null,
    skills: null,
    async startThread() {
      return undefined;
    },
    threadList: {
      backwardsCursor: null,
      data: [],
      nextCursor: null,
    },
    threadRead: null,
  };
}
