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
    async analyzeProject() {
      return {
        apiFileCount: 0,
        componentCount: 0,
        isHarmonyProject: false,
        moduleCount: 0,
        pageCount: 0,
        projectRoot: "D:/Hcode",
        recommendations: [],
        resourceDirCount: 0,
        risks: [],
        routeFileCount: 0,
        stateFileCount: 0,
        summary: "",
        projectType: "unknown",
      };
    },
    async planMigration() {
      return {
        apiMappingCount: 0,
        componentMappingCount: 0,
        pageMappingCount: 0,
        resourceMappingCount: 0,
        riskLevel: "unknown",
        risks: [],
        routeMappingCount: 0,
        sourceRoot: "D:/Hcode",
        sourceStack: "unknown",
        stateMappingCount: 0,
        summary: "",
        targetProject: "harmony",
        taskCount: 0,
      };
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
    async searchDocs() {
      return { query: "", results: [] };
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
    async summarizeDiagnostics() {
      return { diagnostics: [], summary: "" };
    },
    threadList: {
      backwardsCursor: null,
      data: [],
      nextCursor: null,
    },
    threadRead: null,
  };
}
