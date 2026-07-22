import type { ConfigReadResponse } from "../generated/app-server/v2/ConfigReadResponse";
import type { AppsListResponse } from "../generated/app-server/v2/AppsListResponse";
import type { CommandExecParams } from "../generated/app-server/v2/CommandExecParams";
import type { CommandExecResponse } from "../generated/app-server/v2/CommandExecResponse";
import type { ConfigRequirementsReadResponse } from "../generated/app-server/v2/ConfigRequirementsReadResponse";
import type { ConfigValueWriteParams } from "../generated/app-server/v2/ConfigValueWriteParams";
import type { ConfigWriteResponse } from "../generated/app-server/v2/ConfigWriteResponse";
import type { ExperimentalFeatureEnablementSetParams } from "../generated/app-server/v2/ExperimentalFeatureEnablementSetParams";
import type { ExperimentalFeatureEnablementSetResponse } from "../generated/app-server/v2/ExperimentalFeatureEnablementSetResponse";
import type { ExperimentalFeatureListResponse } from "../generated/app-server/v2/ExperimentalFeatureListResponse";
import type { ExternalAgentConfigDetectParams } from "../generated/app-server/v2/ExternalAgentConfigDetectParams";
import type { ExternalAgentConfigDetectResponse } from "../generated/app-server/v2/ExternalAgentConfigDetectResponse";
import type { ExternalAgentConfigImportHistoriesReadResponse } from "../generated/app-server/v2/ExternalAgentConfigImportHistoriesReadResponse";
import type { ExternalAgentConfigImportParams } from "../generated/app-server/v2/ExternalAgentConfigImportParams";
import type { ExternalAgentConfigImportResponse } from "../generated/app-server/v2/ExternalAgentConfigImportResponse";
import type { ExternalAgentConfigImportTypeResult } from "../generated/app-server/v2/ExternalAgentConfigImportTypeResult";
import type { FsChangedNotification } from "../generated/app-server/v2/FsChangedNotification";
import type { FsCopyParams } from "../generated/app-server/v2/FsCopyParams";
import type { FsCopyResponse } from "../generated/app-server/v2/FsCopyResponse";
import type { FsGetMetadataParams } from "../generated/app-server/v2/FsGetMetadataParams";
import type { FsGetMetadataResponse } from "../generated/app-server/v2/FsGetMetadataResponse";
import type { FsCreateDirectoryParams } from "../generated/app-server/v2/FsCreateDirectoryParams";
import type { FsCreateDirectoryResponse } from "../generated/app-server/v2/FsCreateDirectoryResponse";
import type { FsRemoveParams } from "../generated/app-server/v2/FsRemoveParams";
import type { FsRemoveResponse } from "../generated/app-server/v2/FsRemoveResponse";
import type { FsReadDirectoryParams } from "../generated/app-server/v2/FsReadDirectoryParams";
import type { FsReadDirectoryResponse } from "../generated/app-server/v2/FsReadDirectoryResponse";
import type { FsReadFileParams } from "../generated/app-server/v2/FsReadFileParams";
import type { FsReadFileResponse } from "../generated/app-server/v2/FsReadFileResponse";
import type { FsUnwatchParams } from "../generated/app-server/v2/FsUnwatchParams";
import type { FsUnwatchResponse } from "../generated/app-server/v2/FsUnwatchResponse";
import type { FsWatchParams } from "../generated/app-server/v2/FsWatchParams";
import type { FsWatchResponse } from "../generated/app-server/v2/FsWatchResponse";
import type { FsWriteFileParams } from "../generated/app-server/v2/FsWriteFileParams";
import type { FsWriteFileResponse } from "../generated/app-server/v2/FsWriteFileResponse";
import type { FuzzyFileSearchParams } from "../generated/app-server/FuzzyFileSearchParams";
import type { FuzzyFileSearchResponse } from "../generated/app-server/FuzzyFileSearchResponse";
import type { FeedbackUploadResponse } from "../generated/app-server/v2/FeedbackUploadResponse";
import type { GetAccountRateLimitsResponse } from "../generated/app-server/v2/GetAccountRateLimitsResponse";
import type { GetAccountResponse } from "../generated/app-server/v2/GetAccountResponse";
import type { GetAccountTokenUsageResponse } from "../generated/app-server/v2/GetAccountTokenUsageResponse";
import type { GetAuthStatusParams } from "../generated/app-server/GetAuthStatusParams";
import type { GetAuthStatusResponse } from "../generated/app-server/GetAuthStatusResponse";
import type { GetConversationSummaryParams } from "../generated/app-server/GetConversationSummaryParams";
import type { GetConversationSummaryResponse } from "../generated/app-server/GetConversationSummaryResponse";
import type { GitDiffToRemoteParams } from "../generated/app-server/GitDiffToRemoteParams";
import type { GitDiffToRemoteResponse } from "../generated/app-server/GitDiffToRemoteResponse";
import type { HcodeBotConfigReadResponse } from "../generated/app-server/v2/HcodeBotConfigReadResponse";
import type { HcodeBotConfigWriteResponse } from "../generated/app-server/v2/HcodeBotConfigWriteResponse";
import type { HcodeBotControlParams } from "../generated/app-server/v2/HcodeBotControlParams";
import type { HcodeBotControlResponse } from "../generated/app-server/v2/HcodeBotControlResponse";
import type { HcodeBotStatusReadResponse } from "../generated/app-server/v2/HcodeBotStatusReadResponse";
import type { HcodeDiagnosticsSummarizeParams } from "../generated/app-server/v2/HcodeDiagnosticsSummarizeParams";
import type { HcodeDiagnosticsSummarizeResponse } from "../generated/app-server/v2/HcodeDiagnosticsSummarizeResponse";
import type { HcodeDocsIndexSummaryResponse } from "../generated/app-server/v2/HcodeDocsIndexSummaryResponse";
import type { HcodeDocsSearchParams } from "../generated/app-server/v2/HcodeDocsSearchParams";
import type { HcodeDocsSearchResponse } from "../generated/app-server/v2/HcodeDocsSearchResponse";
import type { HcodeMigrationGenerateParams } from "../generated/app-server/v2/HcodeMigrationGenerateParams";
import type { HcodeMigrationGenerateResponse } from "../generated/app-server/v2/HcodeMigrationGenerateResponse";
import type { HcodeMigrationPlanParams } from "../generated/app-server/v2/HcodeMigrationPlanParams";
import type { HcodeMigrationPlanResponse } from "../generated/app-server/v2/HcodeMigrationPlanResponse";
import type { HcodeProjectAnalyzeParams } from "../generated/app-server/v2/HcodeProjectAnalyzeParams";
import type { HcodeProjectAnalyzeResponse } from "../generated/app-server/v2/HcodeProjectAnalyzeResponse";
import type { HcodeProviderConfigReadResponse } from "../generated/app-server/v2/HcodeProviderConfigReadResponse";
import type { HcodeProviderConfigValidateResponse } from "../generated/app-server/v2/HcodeProviderConfigValidateResponse";
import type { HcodeProviderConfigWriteResponse } from "../generated/app-server/v2/HcodeProviderConfigWriteResponse";
import type { HcodeProviderDefaultsListResponse } from "../generated/app-server/v2/HcodeProviderDefaultsListResponse";
import type { HcodeProviderRecommendParams } from "../generated/app-server/v2/HcodeProviderRecommendParams";
import type { HcodeProviderRecommendResponse } from "../generated/app-server/v2/HcodeProviderRecommendResponse";
import type { HcodeSecretsReadResponse } from "../generated/app-server/v2/HcodeSecretsReadResponse";
import type { HcodeSecretsWriteParams } from "../generated/app-server/v2/HcodeSecretsWriteParams";
import type { HcodeSecretsWriteResponse } from "../generated/app-server/v2/HcodeSecretsWriteResponse";
import type { HcodeSecretValueDeleteParams } from "../generated/app-server/v2/HcodeSecretValueDeleteParams";
import type { HcodeSecretValueDeleteResponse } from "../generated/app-server/v2/HcodeSecretValueDeleteResponse";
import type { HcodeSecretValueStatusParams } from "../generated/app-server/v2/HcodeSecretValueStatusParams";
import type { HcodeSecretValueStatusResponse } from "../generated/app-server/v2/HcodeSecretValueStatusResponse";
import type { HcodeSecretValueWriteParams } from "../generated/app-server/v2/HcodeSecretValueWriteParams";
import type { HcodeSecretValueWriteResponse } from "../generated/app-server/v2/HcodeSecretValueWriteResponse";
import type { HcodeSettingsReadResponse } from "../generated/app-server/v2/HcodeSettingsReadResponse";
import type { HcodeToolsBuildCommandParams } from "../generated/app-server/v2/HcodeToolsBuildCommandParams";
import type { HcodeToolsBuildCommandResponse } from "../generated/app-server/v2/HcodeToolsBuildCommandResponse";
import type { HcodeToolsDetectParams } from "../generated/app-server/v2/HcodeToolsDetectParams";
import type { HcodeToolsDetectResponse } from "../generated/app-server/v2/HcodeToolsDetectResponse";
import type { HooksListResponse } from "../generated/app-server/v2/HooksListResponse";
import type { ListMcpServerStatusResponse } from "../generated/app-server/v2/ListMcpServerStatusResponse";
import type { MarketplaceAddParams } from "../generated/app-server/v2/MarketplaceAddParams";
import type { MarketplaceAddResponse } from "../generated/app-server/v2/MarketplaceAddResponse";
import type { MarketplaceRemoveParams } from "../generated/app-server/v2/MarketplaceRemoveParams";
import type { MarketplaceRemoveResponse } from "../generated/app-server/v2/MarketplaceRemoveResponse";
import type { MarketplaceUpgradeParams } from "../generated/app-server/v2/MarketplaceUpgradeParams";
import type { MarketplaceUpgradeResponse } from "../generated/app-server/v2/MarketplaceUpgradeResponse";
import type { McpResourceReadParams } from "../generated/app-server/v2/McpResourceReadParams";
import type { McpResourceReadResponse } from "../generated/app-server/v2/McpResourceReadResponse";
import type { McpServerOauthLoginParams } from "../generated/app-server/v2/McpServerOauthLoginParams";
import type { McpServerOauthLoginResponse } from "../generated/app-server/v2/McpServerOauthLoginResponse";
import type { McpServerRefreshResponse } from "../generated/app-server/v2/McpServerRefreshResponse";
import type { McpServerToolCallParams } from "../generated/app-server/v2/McpServerToolCallParams";
import type { McpServerToolCallResponse } from "../generated/app-server/v2/McpServerToolCallResponse";
import type { ModelListResponse } from "../generated/app-server/v2/ModelListResponse";
import type { ModelProviderCapabilitiesReadResponse } from "../generated/app-server/v2/ModelProviderCapabilitiesReadResponse";
import type { PermissionProfileListResponse } from "../generated/app-server/v2/PermissionProfileListResponse";
import type { PluginInstallParams } from "../generated/app-server/v2/PluginInstallParams";
import type { PluginInstallResponse } from "../generated/app-server/v2/PluginInstallResponse";
import type { PluginListResponse } from "../generated/app-server/v2/PluginListResponse";
import type { PluginReadParams } from "../generated/app-server/v2/PluginReadParams";
import type { PluginReadResponse } from "../generated/app-server/v2/PluginReadResponse";
import type { PluginUninstallParams } from "../generated/app-server/v2/PluginUninstallParams";
import type { PluginUninstallResponse } from "../generated/app-server/v2/PluginUninstallResponse";
import type { ReviewStartParams } from "../generated/app-server/v2/ReviewStartParams";
import type { ReviewStartResponse } from "../generated/app-server/v2/ReviewStartResponse";
import type { SkillsConfigWriteParams } from "../generated/app-server/v2/SkillsConfigWriteParams";
import type { SkillsConfigWriteResponse } from "../generated/app-server/v2/SkillsConfigWriteResponse";
import type { SkillsExtraRootsSetParams } from "../generated/app-server/v2/SkillsExtraRootsSetParams";
import type { SkillsExtraRootsSetResponse } from "../generated/app-server/v2/SkillsExtraRootsSetResponse";
import type { SkillsListResponse } from "../generated/app-server/v2/SkillsListResponse";
import type { ThreadArchiveResponse } from "../generated/app-server/v2/ThreadArchiveResponse";
import type { ThreadCompactStartResponse } from "../generated/app-server/v2/ThreadCompactStartResponse";
import type { ThreadDeleteResponse } from "../generated/app-server/v2/ThreadDeleteResponse";
import type { ThreadForkResponse } from "../generated/app-server/v2/ThreadForkResponse";
import type { ThreadGoalClearResponse } from "../generated/app-server/v2/ThreadGoalClearResponse";
import type { ThreadGoalSetParams } from "../generated/app-server/v2/ThreadGoalSetParams";
import type { ThreadGoalSetResponse } from "../generated/app-server/v2/ThreadGoalSetResponse";
import type { ThreadGoal } from "../generated/app-server/v2/ThreadGoal";
import type { ThreadListResponse } from "../generated/app-server/v2/ThreadListResponse";
import type { ThreadListParams } from "../generated/app-server/v2/ThreadListParams";
import type { ThreadReadResponse } from "../generated/app-server/v2/ThreadReadResponse";
import type { ThreadResumeResponse } from "../generated/app-server/v2/ThreadResumeResponse";
import type { ThreadSetNameResponse } from "../generated/app-server/v2/ThreadSetNameResponse";
import type { ThreadShellCommandResponse } from "../generated/app-server/v2/ThreadShellCommandResponse";
import type { TurnInterruptResponse } from "../generated/app-server/v2/TurnInterruptResponse";
import type { TurnStartResponse } from "../generated/app-server/v2/TurnStartResponse";
import type { TurnSteerResponse } from "../generated/app-server/v2/TurnSteerResponse";
import type { WindowsSandboxReadinessResponse } from "../generated/app-server/v2/WindowsSandboxReadinessResponse";
import type { WindowsSandboxSetupStartParams } from "../generated/app-server/v2/WindowsSandboxSetupStartParams";
import type { WindowsSandboxSetupStartResponse } from "../generated/app-server/v2/WindowsSandboxSetupStartResponse";
import type { ThreadState } from "../features/threads/threadTypes";
import type { ApprovalRequestState } from "../features/threads/threadTypes";

export interface AppServerConnectionState {
  status: "connecting" | "connected" | "error";
  url: string;
  errorMessage: string | null;
  userAgent: string | null;
  codexHome: string | null;
  platformOs: string | null;
  desktopRuntime: {
    appId: string;
    appName: string;
    appVersion: string;
    appServerManaged: boolean;
    appServerOwnership: "unresolved" | "owned" | "external" | "unavailable";
    appServerProcessId: number | null;
    appServerWsUrl: string;
    documentsPath: string;
    exePath: string;
    expectedRuntimePath: string;
    homePath: string;
    hcodeSkillsRoot: string;
    isPackaged: boolean;
    logsPath: string;
    pendingDeepLinks: string[];
    pendingWorkspaceFiles: string[];
    platform: string;
    processId: number;
    protocol: string;
    protocolRegistered: boolean;
    rendererMode: "development-url" | "packaged-file";
    runtimeCommand: string;
    runtimeCommandSource: "env" | "packaged" | "development" | "path";
    runtimeExists: boolean;
    runtimeManifest: {
      arch: string;
      binaries: string[];
      platform: string;
      profile: string;
    } | null;
    runtimeManifestPath: string;
    runtimePlatformDir: string;
    userDataPath: string;
  } | null;
  workspaceRoot: string | null;
}

export interface AppServerRuntimeData {
  account: GetAccountResponse | null;
  accountRateLimits: GetAccountRateLimitsResponse | null;
  accountUsage: GetAccountTokenUsageResponse | null;
  apps: AppsListResponse | null;
  config: ConfigReadResponse | null;
  configRequirements: ConfigRequirementsReadResponse | null;
  docsSummary: HcodeDocsIndexSummaryResponse | null;
  errors: Record<string, string>;
  experimentalFeatures: ExperimentalFeatureListResponse | null;
  externalAgentConfigDetection: ExternalAgentConfigDetectResponse | null;
  externalAgentConfigImportHistories: ExternalAgentConfigImportHistoriesReadResponse | null;
  externalAgentConfigImportStatus: {
    completed: boolean;
    importId: string;
    itemTypeResults: ExternalAgentConfigImportTypeResult[];
  } | null;
  filesystemChanges: FsChangedNotification[];
  botConfig: HcodeBotConfigReadResponse | null;
  botStatus: HcodeBotStatusReadResponse | null;
  hcodeSettings: HcodeSettingsReadResponse | null;
  hooks: HooksListResponse | null;
  authStatus: GetAuthStatusResponse | null;
  gitDiffToRemote: GitDiffToRemoteResponse | null;
  pendingApprovals: ApprovalRequestState[];
  lastActionError: string | null;
  mcpServers: ListMcpServerStatusResponse | null;
  modelList: ModelListResponse | null;
  modelProviderCapabilities: ModelProviderCapabilitiesReadResponse | null;
  permissionProfiles: PermissionProfileListResponse | null;
  plugins: PluginListResponse | null;
  providerConfig: HcodeProviderConfigReadResponse | null;
  providerDefaults: HcodeProviderDefaultsListResponse | null;
  secrets: HcodeSecretsReadResponse | null;
  selectedThread: ThreadState | null;
  selectedThreadGoal: ThreadGoal | null;
  selectedThreadId: string | null;
  skills: SkillsListResponse | null;
  threadList: ThreadListResponse | null;
  threadRead: ThreadReadResponse | null;
  windowsSandboxReadiness: WindowsSandboxReadinessResponse | null;
}

export interface AppServerRuntimeState extends AppServerRuntimeData {
  connection: AppServerConnectionState;
}

export interface AutomationRunParams {
  cwd: string;
  prompt: string;
  title: string;
}

export interface AutomationRunResponse {
  threadId: string;
  turnId: string;
}

export interface BotMessageRunParams {
  cwd: string;
  messageId: string;
  platform: "qq" | "weChat" | "feishu";
  senderId: string;
  text: string;
  threadId?: string | null;
  title: string;
}

export interface BotMessageRunResponse {
  threadId: string;
  turnId: string;
}

export interface BotTurnResult {
  error: string | null;
  status: "completed" | "failed" | "inProgress" | "interrupted";
  text: string | null;
}

export interface RuntimeMessageAttachment {
  kind: "file" | "image" | "skill";
  name: string;
  path: string;
}

export interface RuntimeCommandOutputChunk {
  capReached: boolean;
  stream: "stdout" | "stderr";
  text: string;
}

export interface AppServerRuntimeController extends AppServerRuntimeState {
  answerApproval(id: string | number, decision: "accept" | "acceptForSession" | "acceptAlways" | "decline"): void;
  answerUserInput(id: string | number, answers: Record<string, string[]>): void;
  answerMcpElicitation(id: string | number, action: "accept" | "decline" | "cancel", content?: unknown): void;
  answerDynamicToolInput(id: string | number, output: string, success: boolean): void;
  archiveSelectedThread(): Promise<ThreadArchiveResponse>;
  archiveThread(threadId: string): Promise<ThreadArchiveResponse>;
  analyzeProject(params: HcodeProjectAnalyzeParams): Promise<HcodeProjectAnalyzeResponse>;
  buildHcodeToolCommand(params: HcodeToolsBuildCommandParams): Promise<HcodeToolsBuildCommandResponse>;
  clearSelectedThreadGoal(): Promise<ThreadGoalClearResponse>;
  compactSelectedThread(): Promise<ThreadCompactStartResponse>;
  executeCommand(params: CommandExecParams, onOutput?: (chunk: RuntimeCommandOutputChunk) => void): Promise<CommandExecResponse>;
  writeConfigValue(params: ConfigValueWriteParams): Promise<ConfigWriteResponse>;
  deleteSelectedThread(): Promise<ThreadDeleteResponse>;
  deleteThread(threadId: string): Promise<ThreadDeleteResponse>;
  deleteSecretValue(params: HcodeSecretValueDeleteParams): Promise<HcodeSecretValueDeleteResponse>;
  detectHcodeTools(params: HcodeToolsDetectParams): Promise<HcodeToolsDetectResponse>;
  forkSelectedThread(): Promise<ThreadForkResponse>;
  submitMessageFeedback(classification: "positive" | "negative", itemId: string): Promise<FeedbackUploadResponse>;
  generateMigration(params: HcodeMigrationGenerateParams): Promise<HcodeMigrationGenerateResponse>;
  installPlugin(params: PluginInstallParams): Promise<PluginInstallResponse>;
  addMarketplace(params: MarketplaceAddParams): Promise<MarketplaceAddResponse>;
  removeMarketplace(params: MarketplaceRemoveParams): Promise<MarketplaceRemoveResponse>;
  upgradeMarketplace(params: MarketplaceUpgradeParams): Promise<MarketplaceUpgradeResponse>;
  loginMcpServer(params: McpServerOauthLoginParams): Promise<McpServerOauthLoginResponse>;
  readMcpResource(params: McpResourceReadParams): Promise<McpResourceReadResponse>;
  readPlugin(params: PluginReadParams): Promise<PluginReadResponse>;
  readSecretValueStatus(params: HcodeSecretValueStatusParams): Promise<HcodeSecretValueStatusResponse>;
  reloadMcpServers(): Promise<McpServerRefreshResponse>;
  reviewCurrentThread(params: Omit<ReviewStartParams, "threadId">): Promise<ReviewStartResponse>;
  runMcpTool(params: McpServerToolCallParams): Promise<McpServerToolCallResponse>;
  planMigration(params: HcodeMigrationPlanParams): Promise<HcodeMigrationPlanResponse>;
  recommendProvider(params: HcodeProviderRecommendParams): Promise<HcodeProviderRecommendResponse>;
  refresh(): void;
  refreshCapabilityState(): Promise<void>;
  refreshAccountState(): Promise<void>;
  refreshThreadList(): Promise<ThreadListResponse>;
  detectExternalAgentConfig(params: ExternalAgentConfigDetectParams): Promise<ExternalAgentConfigDetectResponse>;
  importExternalAgentConfig(params: ExternalAgentConfigImportParams): Promise<ExternalAgentConfigImportResponse>;
  readExternalAgentImportHistories(): Promise<ExternalAgentConfigImportHistoriesReadResponse>;
  copyPath(params: FsCopyParams): Promise<FsCopyResponse>;
  readFsDirectory(params: FsReadDirectoryParams): Promise<FsReadDirectoryResponse>;
  readFsFile(params: FsReadFileParams): Promise<FsReadFileResponse>;
  readFsMetadata(params: FsGetMetadataParams): Promise<FsGetMetadataResponse>;
  createDirectory(params: FsCreateDirectoryParams): Promise<FsCreateDirectoryResponse>;
  removePath(params: FsRemoveParams): Promise<FsRemoveResponse>;
  unwatchPath(params: FsUnwatchParams): Promise<FsUnwatchResponse>;
  watchPath(params: FsWatchParams): Promise<FsWatchResponse>;
  writeFsFile(params: FsWriteFileParams): Promise<FsWriteFileResponse>;
  searchFiles(params: FuzzyFileSearchParams): Promise<FuzzyFileSearchResponse>;
  readAuthStatus(params: GetAuthStatusParams): Promise<GetAuthStatusResponse>;
  readConversationSummary(params: GetConversationSummaryParams): Promise<GetConversationSummaryResponse>;
  readGitDiffToRemote(params: GitDiffToRemoteParams): Promise<GitDiffToRemoteResponse>;
  loadMoreThreads(): Promise<ThreadListResponse | null>;
  listThreads(params: Omit<ThreadListParams, "cwd">): Promise<ThreadListResponse>;
  saveBotConfig(configToml: string): Promise<HcodeBotConfigWriteResponse>;
  validateProviderConfig(configToml: string): Promise<HcodeProviderConfigValidateResponse>;
  controlBot(params: HcodeBotControlParams): Promise<HcodeBotControlResponse>;
  saveProviderConfig(configToml: string): Promise<HcodeProviderConfigWriteResponse>;
  saveSecrets(params: HcodeSecretsWriteParams): Promise<HcodeSecretsWriteResponse>;
  saveSecretValue(params: HcodeSecretValueWriteParams): Promise<HcodeSecretValueWriteResponse>;
  searchDocs(params: HcodeDocsSearchParams): Promise<HcodeDocsSearchResponse>;
  sendMessage(text: string, attachments?: RuntimeMessageAttachment[]): Promise<void>;
  steerSelectedTurn(text: string, attachments?: RuntimeMessageAttachment[]): Promise<TurnSteerResponse | TurnStartResponse>;
  selectThread(threadId: string): Promise<void>;
  setExperimentalFeatureEnablement(params: ExperimentalFeatureEnablementSetParams): Promise<ExperimentalFeatureEnablementSetResponse>;
  setSkillEnabled(params: SkillsConfigWriteParams): Promise<SkillsConfigWriteResponse>;
  setSkillsExtraRoots(params: SkillsExtraRootsSetParams): Promise<SkillsExtraRootsSetResponse>;
  setSelectedThreadGoal(params: Omit<ThreadGoalSetParams, "threadId">): Promise<ThreadGoalSetResponse>;
  setSelectedThreadName(name: string): Promise<ThreadSetNameResponse>;
  startThread(cwd?: string): Promise<void>;
  updateThread(threadId: string, updates: { cwd?: string; name?: string }): Promise<ThreadSetNameResponse | void>;
  startWindowsSandboxSetup(params: WindowsSandboxSetupStartParams): Promise<WindowsSandboxSetupStartResponse>;
  summarizeDiagnostics(params: HcodeDiagnosticsSummarizeParams): Promise<HcodeDiagnosticsSummarizeResponse>;
  interruptSelectedTurn(): Promise<TurnInterruptResponse>;
  resumeSelectedThread(): Promise<ThreadResumeResponse>;
  runSelectedThreadShellCommand(command: string): Promise<ThreadShellCommandResponse>;
  runAutomation(params: AutomationRunParams): Promise<AutomationRunResponse>;
  runBotMessage(params: BotMessageRunParams): Promise<BotMessageRunResponse>;
  readBotTurnResult(threadId: string, turnId: string): Promise<BotTurnResult>;
  uninstallPlugin(params: PluginUninstallParams): Promise<PluginUninstallResponse>;
}
