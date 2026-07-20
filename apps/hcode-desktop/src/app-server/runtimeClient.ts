import { createJsonRpcClient } from "./jsonRpc";
import { appServerMethods } from "./methods";
import type { JsonRpcTransport } from "./transport";
import type { AppsListParams } from "../generated/app-server/v2/AppsListParams";
import type { AppsListResponse } from "../generated/app-server/v2/AppsListResponse";
import type { ClientInfo } from "../generated/app-server/ClientInfo";
import type { InitializeCapabilities } from "../generated/app-server/InitializeCapabilities";
import type { InitializeParams } from "../generated/app-server/InitializeParams";
import type { InitializeResponse } from "../generated/app-server/InitializeResponse";
import type { CommandExecParams } from "../generated/app-server/v2/CommandExecParams";
import type { CommandExecResponse } from "../generated/app-server/v2/CommandExecResponse";
import type { ConfigRequirementsReadResponse } from "../generated/app-server/v2/ConfigRequirementsReadResponse";
import type { ConfigReadParams } from "../generated/app-server/v2/ConfigReadParams";
import type { ConfigReadResponse } from "../generated/app-server/v2/ConfigReadResponse";
import type { ConfigValueWriteParams } from "../generated/app-server/v2/ConfigValueWriteParams";
import type { ConfigWriteResponse } from "../generated/app-server/v2/ConfigWriteResponse";
import type { ExperimentalFeatureEnablementSetParams } from "../generated/app-server/v2/ExperimentalFeatureEnablementSetParams";
import type { ExperimentalFeatureEnablementSetResponse } from "../generated/app-server/v2/ExperimentalFeatureEnablementSetResponse";
import type { ExperimentalFeatureListParams } from "../generated/app-server/v2/ExperimentalFeatureListParams";
import type { ExperimentalFeatureListResponse } from "../generated/app-server/v2/ExperimentalFeatureListResponse";
import type { ExternalAgentConfigDetectParams } from "../generated/app-server/v2/ExternalAgentConfigDetectParams";
import type { ExternalAgentConfigDetectResponse } from "../generated/app-server/v2/ExternalAgentConfigDetectResponse";
import type { ExternalAgentConfigImportHistoriesReadResponse } from "../generated/app-server/v2/ExternalAgentConfigImportHistoriesReadResponse";
import type { ExternalAgentConfigImportParams } from "../generated/app-server/v2/ExternalAgentConfigImportParams";
import type { ExternalAgentConfigImportResponse } from "../generated/app-server/v2/ExternalAgentConfigImportResponse";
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
import type { FeedbackUploadParams } from "../generated/app-server/v2/FeedbackUploadParams";
import type { FeedbackUploadResponse } from "../generated/app-server/v2/FeedbackUploadResponse";
import type { GetAccountParams } from "../generated/app-server/v2/GetAccountParams";
import type { GetAccountRateLimitsResponse } from "../generated/app-server/v2/GetAccountRateLimitsResponse";
import type { GetAccountResponse } from "../generated/app-server/v2/GetAccountResponse";
import type { GetAccountTokenUsageResponse } from "../generated/app-server/v2/GetAccountTokenUsageResponse";
import type { GetAuthStatusParams } from "../generated/app-server/GetAuthStatusParams";
import type { GetAuthStatusResponse } from "../generated/app-server/GetAuthStatusResponse";
import type { GetConversationSummaryParams } from "../generated/app-server/GetConversationSummaryParams";
import type { GetConversationSummaryResponse } from "../generated/app-server/GetConversationSummaryResponse";
import type { GitDiffToRemoteParams } from "../generated/app-server/GitDiffToRemoteParams";
import type { GitDiffToRemoteResponse } from "../generated/app-server/GitDiffToRemoteResponse";
import type { HcodeDiagnosticsSummarizeParams } from "../generated/app-server/v2/HcodeDiagnosticsSummarizeParams";
import type { HcodeDiagnosticsSummarizeResponse } from "../generated/app-server/v2/HcodeDiagnosticsSummarizeResponse";
import type { HcodeDocsIndexSummaryParams } from "../generated/app-server/v2/HcodeDocsIndexSummaryParams";
import type { HcodeDocsIndexSummaryResponse } from "../generated/app-server/v2/HcodeDocsIndexSummaryResponse";
import type { HcodeDocsSearchParams } from "../generated/app-server/v2/HcodeDocsSearchParams";
import type { HcodeDocsSearchResponse } from "../generated/app-server/v2/HcodeDocsSearchResponse";
import type { HcodeMigrationPlanParams } from "../generated/app-server/v2/HcodeMigrationPlanParams";
import type { HcodeMigrationPlanResponse } from "../generated/app-server/v2/HcodeMigrationPlanResponse";
import type { HcodeMigrationGenerateParams } from "../generated/app-server/v2/HcodeMigrationGenerateParams";
import type { HcodeMigrationGenerateResponse } from "../generated/app-server/v2/HcodeMigrationGenerateResponse";
import type { HcodeProjectAnalyzeParams } from "../generated/app-server/v2/HcodeProjectAnalyzeParams";
import type { HcodeProjectAnalyzeResponse } from "../generated/app-server/v2/HcodeProjectAnalyzeResponse";
import type { HcodeBotConfigReadParams } from "../generated/app-server/v2/HcodeBotConfigReadParams";
import type { HcodeBotConfigReadResponse } from "../generated/app-server/v2/HcodeBotConfigReadResponse";
import type { HcodeBotConfigWriteParams } from "../generated/app-server/v2/HcodeBotConfigWriteParams";
import type { HcodeBotConfigWriteResponse } from "../generated/app-server/v2/HcodeBotConfigWriteResponse";
import type { HcodeBotControlParams } from "../generated/app-server/v2/HcodeBotControlParams";
import type { HcodeBotControlResponse } from "../generated/app-server/v2/HcodeBotControlResponse";
import type { HcodeBotStatusReadParams } from "../generated/app-server/v2/HcodeBotStatusReadParams";
import type { HcodeBotStatusReadResponse } from "../generated/app-server/v2/HcodeBotStatusReadResponse";
import type { HcodeProviderRecommendParams } from "../generated/app-server/v2/HcodeProviderRecommendParams";
import type { HcodeProviderRecommendResponse } from "../generated/app-server/v2/HcodeProviderRecommendResponse";
import type { HcodeProviderConfigReadParams } from "../generated/app-server/v2/HcodeProviderConfigReadParams";
import type { HcodeProviderConfigReadResponse } from "../generated/app-server/v2/HcodeProviderConfigReadResponse";
import type { HcodeProviderConfigValidateParams } from "../generated/app-server/v2/HcodeProviderConfigValidateParams";
import type { HcodeProviderConfigValidateResponse } from "../generated/app-server/v2/HcodeProviderConfigValidateResponse";
import type { HcodeProviderConfigWriteParams } from "../generated/app-server/v2/HcodeProviderConfigWriteParams";
import type { HcodeProviderConfigWriteResponse } from "../generated/app-server/v2/HcodeProviderConfigWriteResponse";
import type { HcodeProviderDefaultsListParams } from "../generated/app-server/v2/HcodeProviderDefaultsListParams";
import type { HcodeProviderDefaultsListResponse } from "../generated/app-server/v2/HcodeProviderDefaultsListResponse";
import type { HcodeSecretsReadParams } from "../generated/app-server/v2/HcodeSecretsReadParams";
import type { HcodeSecretsReadResponse } from "../generated/app-server/v2/HcodeSecretsReadResponse";
import type { HcodeSecretsWriteParams } from "../generated/app-server/v2/HcodeSecretsWriteParams";
import type { HcodeSecretsWriteResponse } from "../generated/app-server/v2/HcodeSecretsWriteResponse";
import type { HcodeSecretValueDeleteParams } from "../generated/app-server/v2/HcodeSecretValueDeleteParams";
import type { HcodeSecretValueDeleteResponse } from "../generated/app-server/v2/HcodeSecretValueDeleteResponse";
import type { HcodeSecretValueStatusParams } from "../generated/app-server/v2/HcodeSecretValueStatusParams";
import type { HcodeSecretValueStatusResponse } from "../generated/app-server/v2/HcodeSecretValueStatusResponse";
import type { HcodeSecretValueWriteParams } from "../generated/app-server/v2/HcodeSecretValueWriteParams";
import type { HcodeSecretValueWriteResponse } from "../generated/app-server/v2/HcodeSecretValueWriteResponse";
import type { HcodeSettingsReadParams } from "../generated/app-server/v2/HcodeSettingsReadParams";
import type { HcodeSettingsReadResponse } from "../generated/app-server/v2/HcodeSettingsReadResponse";
import type { HcodeToolsBuildCommandParams } from "../generated/app-server/v2/HcodeToolsBuildCommandParams";
import type { HcodeToolsBuildCommandResponse } from "../generated/app-server/v2/HcodeToolsBuildCommandResponse";
import type { HcodeToolsDetectParams } from "../generated/app-server/v2/HcodeToolsDetectParams";
import type { HcodeToolsDetectResponse } from "../generated/app-server/v2/HcodeToolsDetectResponse";
import type { HooksListParams } from "../generated/app-server/v2/HooksListParams";
import type { HooksListResponse } from "../generated/app-server/v2/HooksListResponse";
import type { ListMcpServerStatusParams } from "../generated/app-server/v2/ListMcpServerStatusParams";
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
import type { ModelListParams } from "../generated/app-server/v2/ModelListParams";
import type { ModelListResponse } from "../generated/app-server/v2/ModelListResponse";
import type { ModelProviderCapabilitiesReadParams } from "../generated/app-server/v2/ModelProviderCapabilitiesReadParams";
import type { ModelProviderCapabilitiesReadResponse } from "../generated/app-server/v2/ModelProviderCapabilitiesReadResponse";
import type { PermissionProfileListParams } from "../generated/app-server/v2/PermissionProfileListParams";
import type { PermissionProfileListResponse } from "../generated/app-server/v2/PermissionProfileListResponse";
import type { PluginInstallParams } from "../generated/app-server/v2/PluginInstallParams";
import type { PluginInstallResponse } from "../generated/app-server/v2/PluginInstallResponse";
import type { PluginListParams } from "../generated/app-server/v2/PluginListParams";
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
import type { SkillsListParams } from "../generated/app-server/v2/SkillsListParams";
import type { SkillsListResponse } from "../generated/app-server/v2/SkillsListResponse";
import type { ThreadArchiveParams } from "../generated/app-server/v2/ThreadArchiveParams";
import type { ThreadArchiveResponse } from "../generated/app-server/v2/ThreadArchiveResponse";
import type { ThreadCompactStartParams } from "../generated/app-server/v2/ThreadCompactStartParams";
import type { ThreadCompactStartResponse } from "../generated/app-server/v2/ThreadCompactStartResponse";
import type { ThreadDeleteParams } from "../generated/app-server/v2/ThreadDeleteParams";
import type { ThreadDeleteResponse } from "../generated/app-server/v2/ThreadDeleteResponse";
import type { ThreadForkParams } from "../generated/app-server/v2/ThreadForkParams";
import type { ThreadForkResponse } from "../generated/app-server/v2/ThreadForkResponse";
import type { ThreadGoalClearParams } from "../generated/app-server/v2/ThreadGoalClearParams";
import type { ThreadGoalClearResponse } from "../generated/app-server/v2/ThreadGoalClearResponse";
import type { ThreadGoalGetParams } from "../generated/app-server/v2/ThreadGoalGetParams";
import type { ThreadGoalGetResponse } from "../generated/app-server/v2/ThreadGoalGetResponse";
import type { ThreadGoalSetParams } from "../generated/app-server/v2/ThreadGoalSetParams";
import type { ThreadGoalSetResponse } from "../generated/app-server/v2/ThreadGoalSetResponse";
import type { ThreadListParams } from "../generated/app-server/v2/ThreadListParams";
import type { ThreadListResponse } from "../generated/app-server/v2/ThreadListResponse";
import type { ThreadReadParams } from "../generated/app-server/v2/ThreadReadParams";
import type { ThreadReadResponse } from "../generated/app-server/v2/ThreadReadResponse";
import type { ThreadResumeParams } from "../generated/app-server/v2/ThreadResumeParams";
import type { ThreadResumeResponse } from "../generated/app-server/v2/ThreadResumeResponse";
import type { ThreadSetNameParams } from "../generated/app-server/v2/ThreadSetNameParams";
import type { ThreadSetNameResponse } from "../generated/app-server/v2/ThreadSetNameResponse";
import type { ThreadShellCommandParams } from "../generated/app-server/v2/ThreadShellCommandParams";
import type { ThreadShellCommandResponse } from "../generated/app-server/v2/ThreadShellCommandResponse";
import type { ThreadStartParams } from "../generated/app-server/v2/ThreadStartParams";
import type { ThreadStartResponse } from "../generated/app-server/v2/ThreadStartResponse";
import type { TurnInterruptParams } from "../generated/app-server/v2/TurnInterruptParams";
import type { TurnInterruptResponse } from "../generated/app-server/v2/TurnInterruptResponse";
import type { TurnSteerParams } from "../generated/app-server/v2/TurnSteerParams";
import type { TurnSteerResponse } from "../generated/app-server/v2/TurnSteerResponse";
import type { TurnStartParams } from "../generated/app-server/v2/TurnStartParams";
import type { TurnStartResponse } from "../generated/app-server/v2/TurnStartResponse";
import type { WindowsSandboxReadinessResponse } from "../generated/app-server/v2/WindowsSandboxReadinessResponse";
import type { WindowsSandboxSetupStartParams } from "../generated/app-server/v2/WindowsSandboxSetupStartParams";
import type { WindowsSandboxSetupStartResponse } from "../generated/app-server/v2/WindowsSandboxSetupStartResponse";

export function createRuntimeClient(transport: JsonRpcTransport) {
  const rpc = createJsonRpcClient(transport);

  return {
    accountRateLimitsRead() {
      return rpc.request<undefined, GetAccountRateLimitsResponse>(appServerMethods.accountRateLimitsRead, undefined);
    },
    accountRead(params: GetAccountParams) {
      return rpc.request<GetAccountParams, GetAccountResponse>(appServerMethods.accountRead, params);
    },
    accountUsageRead() {
      return rpc.request<undefined, GetAccountTokenUsageResponse>(appServerMethods.accountUsageRead, undefined);
    },
    appList(params: AppsListParams) {
      return rpc.request<AppsListParams, AppsListResponse>(appServerMethods.appList, params);
    },
    commandExec(params: CommandExecParams) {
      return rpc.request<CommandExecParams, CommandExecResponse>(appServerMethods.commandExec, params);
    },
    configRequirementsRead() {
      return rpc.request<undefined, ConfigRequirementsReadResponse>(appServerMethods.configRequirementsRead, undefined);
    },
    configRead(params: ConfigReadParams) {
      return rpc.request<ConfigReadParams, ConfigReadResponse>(appServerMethods.configRead, params);
    },
    configValueWrite(params: ConfigValueWriteParams) {
      return rpc.request<ConfigValueWriteParams, ConfigWriteResponse>(appServerMethods.configValueWrite, params);
    },
    experimentalFeatureEnablementSet(params: ExperimentalFeatureEnablementSetParams) {
      return rpc.request<ExperimentalFeatureEnablementSetParams, ExperimentalFeatureEnablementSetResponse>(
        appServerMethods.experimentalFeatureEnablementSet,
        params,
      );
    },
    experimentalFeatureList(params: ExperimentalFeatureListParams) {
      return rpc.request<ExperimentalFeatureListParams, ExperimentalFeatureListResponse>(
        appServerMethods.experimentalFeatureList,
        params,
      );
    },
    externalAgentConfigDetect(params: ExternalAgentConfigDetectParams) {
      return rpc.request<ExternalAgentConfigDetectParams, ExternalAgentConfigDetectResponse>(
        appServerMethods.externalAgentConfigDetect,
        params,
      );
    },
    externalAgentConfigImport(params: ExternalAgentConfigImportParams) {
      return rpc.request<ExternalAgentConfigImportParams, ExternalAgentConfigImportResponse>(
        appServerMethods.externalAgentConfigImport,
        params,
      );
    },
    externalAgentConfigImportReadHistories() {
      return rpc.request<undefined, ExternalAgentConfigImportHistoriesReadResponse>(
        appServerMethods.externalAgentConfigImportReadHistories,
        undefined,
      );
    },
    fsGetMetadata(params: FsGetMetadataParams) {
      return rpc.request<FsGetMetadataParams, FsGetMetadataResponse>(appServerMethods.fsGetMetadata, params);
    },
    fsCopy(params: FsCopyParams) {
      return rpc.request<FsCopyParams, FsCopyResponse>(appServerMethods.fsCopy, params);
    },
    fsCreateDirectory(params: FsCreateDirectoryParams) {
      return rpc.request<FsCreateDirectoryParams, FsCreateDirectoryResponse>(appServerMethods.fsCreateDirectory, params);
    },
    fsRemove(params: FsRemoveParams) {
      return rpc.request<FsRemoveParams, FsRemoveResponse>(appServerMethods.fsRemove, params);
    },
    fsReadDirectory(params: FsReadDirectoryParams) {
      return rpc.request<FsReadDirectoryParams, FsReadDirectoryResponse>(appServerMethods.fsReadDirectory, params);
    },
    fsReadFile(params: FsReadFileParams) {
      return rpc.request<FsReadFileParams, FsReadFileResponse>(appServerMethods.fsReadFile, params);
    },
    fsUnwatch(params: FsUnwatchParams) {
      return rpc.request<FsUnwatchParams, FsUnwatchResponse>(appServerMethods.fsUnwatch, params);
    },
    fsWatch(params: FsWatchParams) {
      return rpc.request<FsWatchParams, FsWatchResponse>(appServerMethods.fsWatch, params);
    },
    fsWriteFile(params: FsWriteFileParams) {
      return rpc.request<FsWriteFileParams, FsWriteFileResponse>(appServerMethods.fsWriteFile, params);
    },
    fuzzyFileSearch(params: FuzzyFileSearchParams) {
      return rpc.request<FuzzyFileSearchParams, FuzzyFileSearchResponse>(appServerMethods.fuzzyFileSearch, params);
    },
    feedbackUpload(params: FeedbackUploadParams) {
      return rpc.request<FeedbackUploadParams, FeedbackUploadResponse>(appServerMethods.feedbackUpload, params);
    },
    getAuthStatus(params: GetAuthStatusParams) {
      return rpc.request<GetAuthStatusParams, GetAuthStatusResponse>(appServerMethods.getAuthStatus, params);
    },
    getConversationSummary(params: GetConversationSummaryParams) {
      return rpc.request<GetConversationSummaryParams, GetConversationSummaryResponse>(
        appServerMethods.getConversationSummary,
        params,
      );
    },
    gitDiffToRemote(params: GitDiffToRemoteParams) {
      return rpc.request<GitDiffToRemoteParams, GitDiffToRemoteResponse>(appServerMethods.gitDiffToRemote, params);
    },
    hcodeDocsIndexSummary(params: HcodeDocsIndexSummaryParams) {
      return rpc.request<HcodeDocsIndexSummaryParams, HcodeDocsIndexSummaryResponse>(appServerMethods.hcodeDocsIndexSummary, params);
    },
    hcodeDocsSearch(params: HcodeDocsSearchParams) {
      return rpc.request<HcodeDocsSearchParams, HcodeDocsSearchResponse>(appServerMethods.hcodeDocsSearch, params);
    },
    hcodeProjectAnalyze(params: HcodeProjectAnalyzeParams) {
      return rpc.request<HcodeProjectAnalyzeParams, HcodeProjectAnalyzeResponse>(appServerMethods.hcodeProjectAnalyze, params);
    },
    hcodeDiagnosticsSummarize(params: HcodeDiagnosticsSummarizeParams) {
      return rpc.request<HcodeDiagnosticsSummarizeParams, HcodeDiagnosticsSummarizeResponse>(appServerMethods.hcodeDiagnosticsSummarize, params);
    },
    hcodeMigrationPlan(params: HcodeMigrationPlanParams) {
      return rpc.request<HcodeMigrationPlanParams, HcodeMigrationPlanResponse>(appServerMethods.hcodeMigrationPlan, params);
    },
    hcodeMigrationGenerate(params: HcodeMigrationGenerateParams) {
      return rpc.request<HcodeMigrationGenerateParams, HcodeMigrationGenerateResponse>(appServerMethods.hcodeMigrationGenerate, params);
    },
    hcodeProviderConfigRead(params: HcodeProviderConfigReadParams) {
      return rpc.request<HcodeProviderConfigReadParams, HcodeProviderConfigReadResponse>(appServerMethods.hcodeProviderConfigRead, params);
    },
    hcodeProviderConfigValidate(params: HcodeProviderConfigValidateParams) {
      return rpc.request<HcodeProviderConfigValidateParams, HcodeProviderConfigValidateResponse>(appServerMethods.hcodeProviderConfigValidate, params);
    },
    hcodeProviderConfigWrite(params: HcodeProviderConfigWriteParams) {
      return rpc.request<HcodeProviderConfigWriteParams, HcodeProviderConfigWriteResponse>(appServerMethods.hcodeProviderConfigWrite, params);
    },
    hcodeProviderDefaultsList(params: HcodeProviderDefaultsListParams) {
      return rpc.request<HcodeProviderDefaultsListParams, HcodeProviderDefaultsListResponse>(appServerMethods.hcodeProviderDefaultsList, params);
    },
    hcodeProviderRecommend(params: HcodeProviderRecommendParams) {
      return rpc.request<HcodeProviderRecommendParams, HcodeProviderRecommendResponse>(appServerMethods.hcodeProviderRecommend, params);
    },
    hcodeSecretsRead(params: HcodeSecretsReadParams) {
      return rpc.request<HcodeSecretsReadParams, HcodeSecretsReadResponse>(appServerMethods.hcodeSecretsRead, params);
    },
    hcodeSecretsWrite(params: HcodeSecretsWriteParams) {
      return rpc.request<HcodeSecretsWriteParams, HcodeSecretsWriteResponse>(appServerMethods.hcodeSecretsWrite, params);
    },
    hcodeSecretValueWrite(params: HcodeSecretValueWriteParams) {
      return rpc.request<HcodeSecretValueWriteParams, HcodeSecretValueWriteResponse>(appServerMethods.hcodeSecretValueWrite, params);
    },
    hcodeSecretValueDelete(params: HcodeSecretValueDeleteParams) {
      return rpc.request<HcodeSecretValueDeleteParams, HcodeSecretValueDeleteResponse>(appServerMethods.hcodeSecretValueDelete, params);
    },
    hcodeSecretValueStatus(params: HcodeSecretValueStatusParams) {
      return rpc.request<HcodeSecretValueStatusParams, HcodeSecretValueStatusResponse>(appServerMethods.hcodeSecretValueStatus, params);
    },
    hcodeBotConfigRead(params: HcodeBotConfigReadParams) {
      return rpc.request<HcodeBotConfigReadParams, HcodeBotConfigReadResponse>(appServerMethods.hcodeBotConfigRead, params);
    },
    hcodeBotConfigWrite(params: HcodeBotConfigWriteParams) {
      return rpc.request<HcodeBotConfigWriteParams, HcodeBotConfigWriteResponse>(appServerMethods.hcodeBotConfigWrite, params);
    },
    hcodeBotStatusRead(params: HcodeBotStatusReadParams) {
      return rpc.request<HcodeBotStatusReadParams, HcodeBotStatusReadResponse>(appServerMethods.hcodeBotStatusRead, params);
    },
    hcodeBotControl(params: HcodeBotControlParams) {
      return rpc.request<HcodeBotControlParams, HcodeBotControlResponse>(appServerMethods.hcodeBotControl, params);
    },
    hcodeSettingsRead(params: HcodeSettingsReadParams) {
      return rpc.request<HcodeSettingsReadParams, HcodeSettingsReadResponse>(appServerMethods.hcodeSettingsRead, params);
    },
    hcodeToolsDetect(params: HcodeToolsDetectParams) {
      return rpc.request<HcodeToolsDetectParams, HcodeToolsDetectResponse>(appServerMethods.hcodeToolsDetect, params);
    },
    hcodeToolsBuildCommand(params: HcodeToolsBuildCommandParams) {
      return rpc.request<HcodeToolsBuildCommandParams, HcodeToolsBuildCommandResponse>(appServerMethods.hcodeToolsBuildCommand, params);
    },
    hooksList(params: HooksListParams) {
      return rpc.request<HooksListParams, HooksListResponse>(appServerMethods.hooksList, params);
    },
    initialize(clientInfo: ClientInfo, capabilities: InitializeCapabilities) {
      return rpc.request<InitializeParams, InitializeResponse>(appServerMethods.initialize, {
        capabilities,
        clientInfo,
      });
    },
    initialized() {
      rpc.notify(appServerMethods.initialized);
    },
    marketplaceAdd(params: MarketplaceAddParams) {
      return rpc.request<MarketplaceAddParams, MarketplaceAddResponse>(appServerMethods.marketplaceAdd, params);
    },
    marketplaceRemove(params: MarketplaceRemoveParams) {
      return rpc.request<MarketplaceRemoveParams, MarketplaceRemoveResponse>(appServerMethods.marketplaceRemove, params);
    },
    marketplaceUpgrade(params: MarketplaceUpgradeParams) {
      return rpc.request<MarketplaceUpgradeParams, MarketplaceUpgradeResponse>(appServerMethods.marketplaceUpgrade, params);
    },
    mcpServerStatusList(params: ListMcpServerStatusParams) {
      return rpc.request<ListMcpServerStatusParams, ListMcpServerStatusResponse>(appServerMethods.mcpServerStatusList, params);
    },
    mcpServerOauthLogin(params: McpServerOauthLoginParams) {
      return rpc.request<McpServerOauthLoginParams, McpServerOauthLoginResponse>(appServerMethods.mcpServerOauthLogin, params);
    },
    mcpServerReload() {
      return rpc.request<undefined, McpServerRefreshResponse>(appServerMethods.mcpServerReload, undefined);
    },
    mcpServerResourceRead(params: McpResourceReadParams) {
      return rpc.request<McpResourceReadParams, McpResourceReadResponse>(appServerMethods.mcpServerResourceRead, params);
    },
    mcpServerToolCall(params: McpServerToolCallParams) {
      return rpc.request<McpServerToolCallParams, McpServerToolCallResponse>(appServerMethods.mcpServerToolCall, params);
    },
    modelList(params: ModelListParams) {
      return rpc.request<ModelListParams, ModelListResponse>(appServerMethods.modelList, params);
    },
    modelProviderCapabilitiesRead(params: ModelProviderCapabilitiesReadParams) {
      return rpc.request<ModelProviderCapabilitiesReadParams, ModelProviderCapabilitiesReadResponse>(
        appServerMethods.modelProviderCapabilitiesRead,
        params,
      );
    },
    permissionProfileList(params: PermissionProfileListParams) {
      return rpc.request<PermissionProfileListParams, PermissionProfileListResponse>(
        appServerMethods.permissionProfileList,
        params,
      );
    },
    pluginInstall(params: PluginInstallParams) {
      return rpc.request<PluginInstallParams, PluginInstallResponse>(appServerMethods.pluginInstall, params);
    },
    pluginList(params: PluginListParams) {
      return rpc.request<PluginListParams, PluginListResponse>(appServerMethods.pluginList, params);
    },
    pluginRead(params: PluginReadParams) {
      return rpc.request<PluginReadParams, PluginReadResponse>(appServerMethods.pluginRead, params);
    },
    pluginUninstall(params: PluginUninstallParams) {
      return rpc.request<PluginUninstallParams, PluginUninstallResponse>(appServerMethods.pluginUninstall, params);
    },
    reviewStart(params: ReviewStartParams) {
      return rpc.request<ReviewStartParams, ReviewStartResponse>(appServerMethods.reviewStart, params);
    },
    skillsConfigWrite(params: SkillsConfigWriteParams) {
      return rpc.request<SkillsConfigWriteParams, SkillsConfigWriteResponse>(appServerMethods.skillsConfigWrite, params);
    },
    skillsExtraRootsSet(params: SkillsExtraRootsSetParams) {
      return rpc.request<SkillsExtraRootsSetParams, SkillsExtraRootsSetResponse>(appServerMethods.skillsExtraRootsSet, params);
    },
    skillsList(params: SkillsListParams) {
      return rpc.request<SkillsListParams, SkillsListResponse>(appServerMethods.skillsList, params);
    },
    subscribe: rpc.subscribe,
    respond<TResult>(id: number | string, result: TResult) {
      rpc.respond(id, result);
    },
    threadArchive(params: ThreadArchiveParams) {
      return rpc.request<ThreadArchiveParams, ThreadArchiveResponse>(appServerMethods.threadArchive, params);
    },
    threadCompactStart(params: ThreadCompactStartParams) {
      return rpc.request<ThreadCompactStartParams, ThreadCompactStartResponse>(appServerMethods.threadCompactStart, params);
    },
    threadDelete(params: ThreadDeleteParams) {
      return rpc.request<ThreadDeleteParams, ThreadDeleteResponse>(appServerMethods.threadDelete, params);
    },
    threadFork(params: ThreadForkParams) {
      return rpc.request<ThreadForkParams, ThreadForkResponse>(appServerMethods.threadFork, params);
    },
    threadGoalClear(params: ThreadGoalClearParams) {
      return rpc.request<ThreadGoalClearParams, ThreadGoalClearResponse>(appServerMethods.threadGoalClear, params);
    },
    threadGoalGet(params: ThreadGoalGetParams) {
      return rpc.request<ThreadGoalGetParams, ThreadGoalGetResponse>(appServerMethods.threadGoalGet, params);
    },
    threadGoalSet(params: ThreadGoalSetParams) {
      return rpc.request<ThreadGoalSetParams, ThreadGoalSetResponse>(appServerMethods.threadGoalSet, params);
    },
    threadList(params: ThreadListParams) {
      return rpc.request<ThreadListParams, ThreadListResponse>(appServerMethods.threadList, params);
    },
    threadRead(params: ThreadReadParams) {
      return rpc.request<ThreadReadParams, ThreadReadResponse>(appServerMethods.threadRead, params);
    },
    threadResume(params: ThreadResumeParams) {
      return rpc.request<ThreadResumeParams, ThreadResumeResponse>(appServerMethods.threadResume, params);
    },
    threadSetName(params: ThreadSetNameParams) {
      return rpc.request<ThreadSetNameParams, ThreadSetNameResponse>(appServerMethods.threadSetName, params);
    },
    threadShellCommand(params: ThreadShellCommandParams) {
      return rpc.request<ThreadShellCommandParams, ThreadShellCommandResponse>(appServerMethods.threadShellCommand, params);
    },
    threadStart(params: ThreadStartParams) {
      return rpc.request<ThreadStartParams, ThreadStartResponse>(appServerMethods.threadStart, params);
    },
    turnInterrupt(params: TurnInterruptParams) {
      return rpc.request<TurnInterruptParams, TurnInterruptResponse>(appServerMethods.turnInterrupt, params);
    },
    turnSteer(params: TurnSteerParams) {
      return rpc.request<TurnSteerParams, TurnSteerResponse>(appServerMethods.turnSteer, params);
    },
    turnStart(params: TurnStartParams) {
      return rpc.request<TurnStartParams, TurnStartResponse>(appServerMethods.turnStart, params);
    },
    windowsSandboxReadiness() {
      return rpc.request<undefined, WindowsSandboxReadinessResponse>(appServerMethods.windowsSandboxReadiness, undefined);
    },
    windowsSandboxSetupStart(params: WindowsSandboxSetupStartParams) {
      return rpc.request<WindowsSandboxSetupStartParams, WindowsSandboxSetupStartResponse>(
        appServerMethods.windowsSandboxSetupStart,
        params,
      );
    },
  };
}
