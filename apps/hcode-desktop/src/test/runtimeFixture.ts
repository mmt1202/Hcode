import type { AppServerRuntimeController } from "../app-server/runtimeTypes";

export function createRuntimeFixture(): AppServerRuntimeController {
  return {
    account: null,
    accountRateLimits: null,
    accountUsage: null,
    apps: null,
    config: null,
    configRequirements: null,
    connection: {
      codexHome: "D:/Hcode/.codex-test",
      desktopRuntime: {
        appId: "dev.hcode.desktop",
        appName: "HCode",
        appVersion: "0.0.0-fixture",
  appServerManaged: true,
  appServerOwnership: "owned",
        appServerProcessId: 4222,
        appServerWsUrl: "ws://127.0.0.1:4222",
        documentsPath: "D:/Users/Test/Documents",
        exePath: "D:/Hcode/release/HCode.exe",
        expectedRuntimePath: "D:/Hcode/resources/bin/win32-x64/hcode.exe",
        homePath: "D:/Users/Test",
        hcodeSkillsRoot: "D:/Hcode/skills/hcode",
        isPackaged: true,
        logsPath: "D:/Hcode/.logs",
        pendingDeepLinks: [],
        pendingWorkspaceFiles: [],
        platform: "win32",
        processId: 4242,
        protocol: "hcode",
        protocolRegistered: true,
        rendererMode: "packaged-file",
        runtimeCommand: "D:/Hcode/resources/bin/win32-x64/hcode.exe",
        runtimeCommandSource: "packaged",
        runtimeExists: true,
        runtimeManifest: {
          arch: "x64",
          binaries: ["hcode.exe", "hcode.dll"],
          platform: "win32",
          profile: "release",
        },
        runtimeManifestPath: "D:/Hcode/resources/bin/runtime-manifest.json",
        runtimePlatformDir: "win32-x64",
        userDataPath: "D:/Users/Test/AppData/Roaming/HCode",
      },
      errorMessage: null,
      platformOs: "windows",
      status: "connected",
      url: "ws://127.0.0.1:4222",
      userAgent: "hcode-test",
      workspaceRoot: "D:/Hcode",
    },
    docsSummary: null,
    errors: {},
    experimentalFeatures: null,
    externalAgentConfigDetection: null,
    externalAgentConfigImportHistories: null,
    externalAgentConfigImportStatus: null,
    filesystemChanges: [],
    botConfig: null,
    botStatus: null,
    hcodeSettings: null,
    hooks: null,
    authStatus: null,
    gitDiffToRemote: null,
    lastActionError: null,
    mcpServers: null,
    modelList: null,
    modelProviderCapabilities: null,
    permissionProfiles: null,
    pendingApprovals: [],
    plugins: null,
    providerConfig: null,
    providerDefaults: null,
    secrets: null,
    answerApproval() {
      return undefined;
    },
    answerUserInput() {
      return undefined;
    },
    answerMcpElicitation() {
      return undefined;
    },
    answerDynamicToolInput() {
      return undefined;
    },
    async addMarketplace() {
      return {
        alreadyAdded: false,
        installedRoot: "D:/Hcode/.codex/plugins/cache/test",
        marketplaceName: "test",
      };
    },
    async archiveSelectedThread() {
      return {};
    },
    async archiveThread() {
      return {};
    },
    async buildHcodeToolCommand() {
      return {
        actionDescription: "",
        args: [],
        program: "hvigorw",
        tool: "hvigor",
        workingDir: "D:/Hcode",
      };
    },
    async controlBot() {
      return {
        accepted: true,
        message: "ok",
        status: {
          connectionCount: 0,
          connections: [],
          controlServiceUrl: null,
          defaultWorkspace: null,
          enabled: false,
          exists: false,
          issues: [],
          readyCount: 0,
          valid: true,
        },
      };
    },
    async copyPath() {
      return {};
    },
    async createDirectory() {
      return {};
    },
    async deleteSelectedThread() {
      return {};
    },
    async deleteThread() {
      return {};
    },
    async deleteSecretValue() {
      return { deleted: true, secretRef: "secret::hcode::test" };
    },
    async detectExternalAgentConfig() {
      return { items: [] };
    },
    async detectHcodeTools() {
      return { reports: [], summary: "", workspaceRoot: "D:/Hcode" };
    },
    async executeCommand() {
      return { exitCode: 0, stderr: "", stdout: "" };
    },
    async forkSelectedThread() {
      return {} as Awaited<ReturnType<AppServerRuntimeController["forkSelectedThread"]>>;
    },
    async submitMessageFeedback() {
      return { threadId: "fixture-thread" };
    },
    async generateMigration() {
      return { fileCount: 0, files: [] };
    },
    async importExternalAgentConfig() {
      return { importId: "fixture" };
    },
    async installPlugin() {
      return { appsNeedingAuth: [], authPolicy: "ON_USE" };
    },
    async loginMcpServer() {
      return { authorizationUrl: "https://example.invalid/oauth" };
    },
    async listThreads() {
      return {
        backwardsCursor: null,
        data: [],
        nextCursor: null,
      };
    },
    async loadMoreThreads() {
      return null;
    },
    async readMcpResource() {
      return { contents: [] };
    },
    async readPlugin() {
      return {
        plugin: {
          appTemplates: [],
          apps: [],
          description: null,
          hooks: [],
          marketplaceName: "test",
          marketplacePath: null,
          mcpServers: [],
          shareUrl: null,
          skills: [],
          summary: {
            authPolicy: "ON_USE",
            availability: "AVAILABLE",
            enabled: true,
            id: "test",
            installPolicy: "AVAILABLE",
            installed: false,
            interface: null,
            keywords: [],
            localVersion: null,
            name: "test",
            remotePluginId: null,
            shareContext: null,
            source: { type: "remote" },
            version: null,
          },
        },
      };
    },
    async readAuthStatus() {
      return {
        authMethod: "apikey",
        authToken: null,
        requiresOpenaiAuth: false,
      };
    },
    async readConversationSummary() {
      return {
        summary: {
          cliVersion: "fixture",
          conversationId: "fixture-thread",
          cwd: "D:/Hcode",
          gitInfo: null,
          modelProvider: "hcode:test",
          path: "D:/Hcode/.codex/sessions/fixture.jsonl",
          preview: "fixture",
          source: "unknown",
          timestamp: null,
          updatedAt: null,
        },
      };
    },
    async readExternalAgentImportHistories() {
      return { data: [] };
    },
    async readFsDirectory() {
      return { entries: [] };
    },
    async readFsFile() {
      return { dataBase64: "" };
    },
    async readFsMetadata() {
      return {
        createdAtMs: 0,
        isDirectory: false,
        isFile: true,
        isSymlink: false,
        modifiedAtMs: 0,
      };
    },
    async readGitDiffToRemote() {
      return { diff: "", sha: "fixture" };
    },
    async removePath() {
      return {};
    },
    async removeMarketplace() {
      return { installedRoot: null, marketplaceName: "test" };
    },
    async readSecretValueStatus() {
      return { statuses: [] };
    },
    async reloadMcpServers() {
      return {};
    },
    async reviewCurrentThread() {
      return {} as Awaited<ReturnType<AppServerRuntimeController["reviewCurrentThread"]>>;
    },
    async runMcpTool() {
      return { content: [] };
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
    async recommendProvider() {
      return { recommendations: [], task: "sourceAnalysis" };
    },
    async resumeSelectedThread() {
      return {} as Awaited<ReturnType<AppServerRuntimeController["resumeSelectedThread"]>>;
    },
    refresh() {
      return undefined;
    },
    async refreshThreadList() {
      return { backwardsCursor: null, data: [], nextCursor: null };
    },
    async refreshAccountState() {
      return undefined;
    },
    async refreshCapabilityState() {
      return undefined;
    },
    async saveBotConfig() {
      return { connectionCount: 1, issues: [], valid: true };
    },
    async saveProviderConfig() {
      return { issues: [], providerCount: 1, valid: true };
    },
    async validateProviderConfig() {
      return { issues: [], providerCount: 1, valid: true };
    },
    async saveSecretValue() {
      return { secretRef: "secret::hcode::test", stored: true };
    },
    async saveSecrets() {
      return { writtenCount: 0 };
    },
    async searchDocs() {
      return { query: "", results: [] };
    },
    async searchFiles() {
      return { files: [] };
    },
    async selectThread() {
      return undefined;
    },
    async sendMessage() {
      return undefined;
    },
    async steerSelectedTurn() {
      return { turnId: "fixture-turn" };
    },
    async setSkillEnabled() {
      return { effectiveEnabled: true };
    },
    async setSkillsExtraRoots() {
      return {};
    },
    async setExperimentalFeatureEnablement() {
      return { enablement: {} };
    },
    async setSelectedThreadGoal() {
      return {
        goal: {
          createdAt: 0,
          objective: "fixture",
          status: "active",
          threadId: "fixture-thread",
          timeUsedSeconds: 0,
          tokenBudget: null,
          tokensUsed: 0,
          updatedAt: 0,
        },
      };
    },
    async setSelectedThreadName() {
      return {};
    },
    async updateThread() {
      return {};
    },
    async unwatchPath() {
      return {};
    },
    async watchPath() {
      return { path: "D:/Hcode" };
    },
    async clearSelectedThreadGoal() {
      return { cleared: true };
    },
    async compactSelectedThread() {
      return {};
    },
    selectedThread: null,
    selectedThreadGoal: null,
    selectedThreadId: null,
    skills: null,
    async startWindowsSandboxSetup() {
      return { started: true };
    },
    async startThread() {
      return undefined;
    },
    async summarizeDiagnostics() {
      return { diagnostics: [], summary: "" };
    },
    async interruptSelectedTurn() {
      return {};
    },
    async runSelectedThreadShellCommand() {
      return {};
    },
    async runAutomation() {
      return { threadId: "automation-thread", turnId: "automation-turn" };
    },
    async runBotMessage() {
      return { threadId: "bot-thread", turnId: "bot-turn" };
    },
    async readBotTurnResult() {
      return { error: null, status: "completed", text: "Bot response" };
    },
    async uninstallPlugin() {
      return {};
    },
    async upgradeMarketplace() {
      return { errors: [], selectedMarketplaces: [], upgradedRoots: [] };
    },
    async writeConfigValue() {
      return {
        filePath: "D:/Hcode/.codex/config.toml",
        overriddenMetadata: null,
        status: "ok",
        version: "fixture",
      };
    },
    async writeFsFile() {
      return {};
    },
    threadList: {
      backwardsCursor: null,
      data: [],
      nextCursor: null,
    },
    threadRead: null,
    windowsSandboxReadiness: null,
  };
}
