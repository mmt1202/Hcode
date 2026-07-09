import type { AppServerRuntimeClient } from './runtimeClient';
import type { InitializeParams } from '@generated/app-server/InitializeParams';
import type { InitializeResponse } from '@generated/app-server/InitializeResponse';
import type { ThreadStartParams } from '@generated/app-server/v2/ThreadStartParams';
import type { ThreadStartResponse } from '@generated/app-server/v2/ThreadStartResponse';
import type { ThreadResumeParams } from '@generated/app-server/v2/ThreadResumeParams';
import type { ThreadResumeResponse } from '@generated/app-server/v2/ThreadResumeResponse';
import type { ThreadForkParams } from '@generated/app-server/v2/ThreadForkParams';
import type { ThreadForkResponse } from '@generated/app-server/v2/ThreadForkResponse';
import type { ThreadListParams } from '@generated/app-server/v2/ThreadListParams';
import type { ThreadListResponse } from '@generated/app-server/v2/ThreadListResponse';
import type { ThreadArchiveParams } from '@generated/app-server/v2/ThreadArchiveParams';
import type { ThreadUnarchiveParams } from '@generated/app-server/v2/ThreadUnarchiveParams';
import type { ThreadUnarchiveResponse } from '@generated/app-server/v2/ThreadUnarchiveResponse';
import type { ThreadDeleteParams } from '@generated/app-server/v2/ThreadDeleteParams';
import type { ThreadSetNameParams } from '@generated/app-server/v2/ThreadSetNameParams';
import type { ThreadReadParams } from '@generated/app-server/v2/ThreadReadParams';
import type { ThreadReadResponse } from '@generated/app-server/v2/ThreadReadResponse';
import type { ThreadUnsubscribeParams } from '@generated/app-server/v2/ThreadUnsubscribeParams';
import type { TurnStartParams } from '@generated/app-server/v2/TurnStartParams';
import type { TurnStartResponse } from '@generated/app-server/v2/TurnStartResponse';
import type { TurnSteerParams } from '@generated/app-server/v2/TurnSteerParams';
import type { TurnSteerResponse } from '@generated/app-server/v2/TurnSteerResponse';
import type { TurnInterruptParams } from '@generated/app-server/v2/TurnInterruptParams';
import type { ModelListParams } from '@generated/app-server/v2/ModelListParams';
import type { ModelListResponse } from '@generated/app-server/v2/ModelListResponse';
import type { ModelProviderCapabilitiesReadParams } from '@generated/app-server/v2/ModelProviderCapabilitiesReadParams';
import type { ModelProviderCapabilitiesReadResponse } from '@generated/app-server/v2/ModelProviderCapabilitiesReadResponse';
import type { CommandExecParams } from '@generated/app-server/v2/CommandExecParams';
import type { CommandExecResponse } from '@generated/app-server/v2/CommandExecResponse';
import type { CommandExecWriteParams } from '@generated/app-server/v2/CommandExecWriteParams';
import type { CommandExecTerminateParams } from '@generated/app-server/v2/CommandExecTerminateParams';
import type { CommandExecResizeParams } from '@generated/app-server/v2/CommandExecResizeParams';
import type { FsReadDirectoryParams } from '@generated/app-server/v2/FsReadDirectoryParams';
import type { FsReadDirectoryResponse } from '@generated/app-server/v2/FsReadDirectoryResponse';
import type { FsReadFileParams } from '@generated/app-server/v2/FsReadFileParams';
import type { FsReadFileResponse } from '@generated/app-server/v2/FsReadFileResponse';
import type { FsWriteFileParams } from '@generated/app-server/v2/FsWriteFileParams';
import type { FsGetMetadataParams } from '@generated/app-server/v2/FsGetMetadataParams';
import type { FsGetMetadataResponse } from '@generated/app-server/v2/FsGetMetadataResponse';
import type { McpServerToolCallParams } from '@generated/app-server/v2/McpServerToolCallParams';
import type { McpServerToolCallResponse } from '@generated/app-server/v2/McpServerToolCallResponse';
import type { PluginInstallParams } from '@generated/app-server/v2/PluginInstallParams';
import type { PluginInstallResponse } from '@generated/app-server/v2/PluginInstallResponse';
import type { PluginUninstallParams } from '@generated/app-server/v2/PluginUninstallParams';
import type { PluginUninstallResponse } from '@generated/app-server/v2/PluginUninstallResponse';
import type { PluginListParams } from '@generated/app-server/v2/PluginListParams';
import type { PluginListResponse } from '@generated/app-server/v2/PluginListResponse';
import type { SkillsListParams } from '@generated/app-server/v2/SkillsListParams';
import type { SkillsListResponse } from '@generated/app-server/v2/SkillsListResponse';
import type { SkillsConfigWriteParams } from '@generated/app-server/v2/SkillsConfigWriteParams';
import type { ConfigReadParams } from '@generated/app-server/v2/ConfigReadParams';
import type { ConfigReadResponse } from '@generated/app-server/v2/ConfigReadResponse';
import type { ConfigValueWriteParams } from '@generated/app-server/v2/ConfigValueWriteParams';
import type { ConfigBatchWriteParams } from '@generated/app-server/v2/ConfigBatchWriteParams';
import type { ConfigWriteResponse } from '@generated/app-server/v2/ConfigWriteResponse';
import type { HcodeProviderDefaultsListParams } from '@generated/app-server/v2/HcodeProviderDefaultsListParams';
import type { HcodeProviderDefaultsListResponse } from '@generated/app-server/v2/HcodeProviderDefaultsListResponse';
import type { HcodeProviderConfigValidateParams } from '@generated/app-server/v2/HcodeProviderConfigValidateParams';
import type { HcodeProviderConfigValidateResponse } from '@generated/app-server/v2/HcodeProviderConfigValidateResponse';
import type { HcodeProviderConfigReadParams } from '@generated/app-server/v2/HcodeProviderConfigReadParams';
import type { HcodeProviderConfigReadResponse } from '@generated/app-server/v2/HcodeProviderConfigReadResponse';
import type { HcodeProviderConfigWriteParams } from '@generated/app-server/v2/HcodeProviderConfigWriteParams';
import type { HcodeProviderConfigWriteResponse } from '@generated/app-server/v2/HcodeProviderConfigWriteResponse';
import type { HcodeProviderRecommendParams } from '@generated/app-server/v2/HcodeProviderRecommendParams';
import type { HcodeProviderRecommendResponse } from '@generated/app-server/v2/HcodeProviderRecommendResponse';
import type { HcodeDocsIndexSummaryParams } from '@generated/app-server/v2/HcodeDocsIndexSummaryParams';
import type { HcodeDocsIndexSummaryResponse } from '@generated/app-server/v2/HcodeDocsIndexSummaryResponse';
import type { HcodeDocsSearchParams } from '@generated/app-server/v2/HcodeDocsSearchParams';
import type { HcodeDocsSearchResponse } from '@generated/app-server/v2/HcodeDocsSearchResponse';
import type { HcodeProjectAnalyzeParams } from '@generated/app-server/v2/HcodeProjectAnalyzeParams';
import type { HcodeProjectAnalyzeResponse } from '@generated/app-server/v2/HcodeProjectAnalyzeResponse';
import type { HcodeDiagnosticsSummarizeParams } from '@generated/app-server/v2/HcodeDiagnosticsSummarizeParams';
import type { HcodeDiagnosticsSummarizeResponse } from '@generated/app-server/v2/HcodeDiagnosticsSummarizeResponse';
import type { HcodeMigrationPlanParams } from '@generated/app-server/v2/HcodeMigrationPlanParams';
import type { HcodeMigrationPlanResponse } from '@generated/app-server/v2/HcodeMigrationPlanResponse';
import type { HcodeMigrationGenerateParams } from '@generated/app-server/v2/HcodeMigrationGenerateParams';
import type { HcodeMigrationGenerateResponse } from '@generated/app-server/v2/HcodeMigrationGenerateResponse';
import type { HcodeToolsDetectParams } from '@generated/app-server/v2/HcodeToolsDetectParams';
import type { HcodeToolsDetectResponse } from '@generated/app-server/v2/HcodeToolsDetectResponse';
import type { HcodeToolsBuildCommandParams } from '@generated/app-server/v2/HcodeToolsBuildCommandParams';
import type { HcodeToolsBuildCommandResponse } from '@generated/app-server/v2/HcodeToolsBuildCommandResponse';
import type { HcodeSecretsReadParams } from '@generated/app-server/v2/HcodeSecretsReadParams';
import type { HcodeSecretsReadResponse } from '@generated/app-server/v2/HcodeSecretsReadResponse';
import type { HcodeSecretsWriteParams } from '@generated/app-server/v2/HcodeSecretsWriteParams';
import type { HcodeSecretsWriteResponse } from '@generated/app-server/v2/HcodeSecretsWriteResponse';
import type { HcodeBotConfigReadParams } from '@generated/app-server/v2/HcodeBotConfigReadParams';
import type { HcodeBotConfigReadResponse } from '@generated/app-server/v2/HcodeBotConfigReadResponse';
import type { HcodeBotConfigWriteParams } from '@generated/app-server/v2/HcodeBotConfigWriteParams';
import type { HcodeBotConfigWriteResponse } from '@generated/app-server/v2/HcodeBotConfigWriteResponse';
import type { HcodeSettingsReadParams } from '@generated/app-server/v2/HcodeSettingsReadParams';
import type { HcodeSettingsReadResponse } from '@generated/app-server/v2/HcodeSettingsReadResponse';

/**
 * Thin typed wrapper over {@link AppServerRuntimeClient}. Each function is a
 * 1:1 mapping to one JSON-RPC method; this is the only place call sites
 * should import generated param/response types from, so adding a method
 * only touches this file plus whatever UI calls it.
 */
export class AppServerMethods {
  constructor(private readonly client: AppServerRuntimeClient) {}

  initialize(params: InitializeParams) {
    return this.client.request('initialize', params) as Promise<InitializeResponse>;
  }

  // --- Threads --------------------------------------------------------

  threadStart(params: ThreadStartParams) {
    return this.client.request('thread/start', params) as Promise<ThreadStartResponse>;
  }

  threadResume(params: ThreadResumeParams) {
    return this.client.request('thread/resume', params) as Promise<ThreadResumeResponse>;
  }

  threadFork(params: ThreadForkParams) {
    return this.client.request('thread/fork', params) as Promise<ThreadForkResponse>;
  }

  threadList(params: ThreadListParams) {
    return this.client.request('thread/list', params) as Promise<ThreadListResponse>;
  }

  threadArchive(params: ThreadArchiveParams) {
    return this.client.request('thread/archive', params) as Promise<Record<string, never>>;
  }

  threadUnarchive(params: ThreadUnarchiveParams) {
    return this.client.request('thread/unarchive', params) as Promise<ThreadUnarchiveResponse>;
  }

  threadDelete(params: ThreadDeleteParams) {
    return this.client.request('thread/delete', params) as Promise<Record<string, never>>;
  }

  threadSetName(params: ThreadSetNameParams) {
    return this.client.request('thread/name/set', params) as Promise<Record<string, never>>;
  }

  threadRead(params: ThreadReadParams) {
    return this.client.request('thread/read', params) as Promise<ThreadReadResponse>;
  }

  threadUnsubscribe(params: ThreadUnsubscribeParams) {
    return this.client.request('thread/unsubscribe', params) as Promise<Record<string, never>>;
  }

  // --- Turns ------------------------------------------------------------

  turnStart(params: TurnStartParams) {
    return this.client.request('turn/start', params) as Promise<TurnStartResponse>;
  }

  turnSteer(params: TurnSteerParams) {
    return this.client.request('turn/steer', params) as Promise<TurnSteerResponse>;
  }

  turnInterrupt(params: TurnInterruptParams) {
    return this.client.request('turn/interrupt', params) as Promise<Record<string, never>>;
  }

  // --- Models -------------------------------------------------------------

  modelList(params: ModelListParams) {
    return this.client.request('model/list', params) as Promise<ModelListResponse>;
  }

  modelProviderCapabilitiesRead(params: ModelProviderCapabilitiesReadParams) {
    return this.client.request(
      'modelProvider/capabilities/read',
      params,
    ) as Promise<ModelProviderCapabilitiesReadResponse>;
  }

  // --- Execution / filesystem ---------------------------------------------

  commandExec(params: CommandExecParams) {
    return this.client.request('command/exec', params) as Promise<CommandExecResponse>;
  }

  commandExecWrite(params: CommandExecWriteParams) {
    return this.client.request('command/exec/write', params) as Promise<Record<string, never>>;
  }

  commandExecTerminate(params: CommandExecTerminateParams) {
    return this.client.request(
      'command/exec/terminate',
      params,
    ) as Promise<Record<string, never>>;
  }

  commandExecResize(params: CommandExecResizeParams) {
    return this.client.request('command/exec/resize', params) as Promise<Record<string, never>>;
  }

  fsReadDirectory(params: FsReadDirectoryParams) {
    return this.client.request('fs/readDirectory', params) as Promise<FsReadDirectoryResponse>;
  }

  fsReadFile(params: FsReadFileParams) {
    return this.client.request('fs/readFile', params) as Promise<FsReadFileResponse>;
  }

  fsWriteFile(params: FsWriteFileParams) {
    return this.client.request('fs/writeFile', params) as Promise<Record<string, never>>;
  }

  fsGetMetadata(params: FsGetMetadataParams) {
    return this.client.request('fs/getMetadata', params) as Promise<FsGetMetadataResponse>;
  }

  // --- MCP / plugins / skills ----------------------------------------------

  mcpServerToolCall(params: McpServerToolCallParams) {
    return this.client.request('mcpServer/tool/call', params) as Promise<McpServerToolCallResponse>;
  }

  pluginInstall(params: PluginInstallParams) {
    return this.client.request('plugin/install', params) as Promise<PluginInstallResponse>;
  }

  pluginUninstall(params: PluginUninstallParams) {
    return this.client.request('plugin/uninstall', params) as Promise<PluginUninstallResponse>;
  }

  pluginList(params: PluginListParams) {
    return this.client.request('plugin/list', params) as Promise<PluginListResponse>;
  }

  skillsList(params: SkillsListParams) {
    return this.client.request('skills/list', params) as Promise<SkillsListResponse>;
  }

  skillsConfigWrite(params: SkillsConfigWriteParams) {
    return this.client.request('skills/config/write', params) as Promise<Record<string, never>>;
  }

  // --- Config -------------------------------------------------------------

  configRead(params: ConfigReadParams) {
    return this.client.request('config/read', params) as Promise<ConfigReadResponse>;
  }

  configValueWrite(params: ConfigValueWriteParams) {
    return this.client.request('config/value/write', params) as Promise<Record<string, never>>;
  }

  configBatchWrite(params: ConfigBatchWriteParams) {
    return this.client.request('config/batchWrite', params) as Promise<ConfigWriteResponse>;
  }

  // --- HCode: providers -----------------------------------------------------

  hcodeProviderDefaultsList(params: HcodeProviderDefaultsListParams) {
    return this.client.request(
      'hcodeProvider/defaults/list',
      params,
    ) as Promise<HcodeProviderDefaultsListResponse>;
  }

  hcodeProviderConfigValidate(params: HcodeProviderConfigValidateParams) {
    return this.client.request(
      'hcodeProvider/config/validate',
      params,
    ) as Promise<HcodeProviderConfigValidateResponse>;
  }

  hcodeProviderConfigRead(params: HcodeProviderConfigReadParams) {
    return this.client.request(
      'hcodeProvider/config/read',
      params,
    ) as Promise<HcodeProviderConfigReadResponse>;
  }

  hcodeProviderConfigWrite(params: HcodeProviderConfigWriteParams) {
    return this.client.request(
      'hcodeProvider/config/write',
      params,
    ) as Promise<HcodeProviderConfigWriteResponse>;
  }

  hcodeProviderRecommend(params: HcodeProviderRecommendParams) {
    return this.client.request(
      'hcodeProvider/recommend',
      params,
    ) as Promise<HcodeProviderRecommendResponse>;
  }

  // --- HCode: docs ----------------------------------------------------------

  hcodeDocsIndexSummary(params: HcodeDocsIndexSummaryParams) {
    return this.client.request(
      'hcodeDocs/index/summary',
      params,
    ) as Promise<HcodeDocsIndexSummaryResponse>;
  }

  hcodeDocsSearch(params: HcodeDocsSearchParams) {
    return this.client.request('hcodeDocs/search', params) as Promise<HcodeDocsSearchResponse>;
  }

  // --- HCode: project / diagnostics / migration ------------------------------

  hcodeProjectAnalyze(params: HcodeProjectAnalyzeParams) {
    return this.client.request(
      'hcodeProject/analyze',
      params,
    ) as Promise<HcodeProjectAnalyzeResponse>;
  }

  hcodeDiagnosticsSummarize(params: HcodeDiagnosticsSummarizeParams) {
    return this.client.request(
      'hcodeDiagnostics/summarize',
      params,
    ) as Promise<HcodeDiagnosticsSummarizeResponse>;
  }

  hcodeMigrationPlan(params: HcodeMigrationPlanParams) {
    return this.client.request(
      'hcodeMigration/plan',
      params,
    ) as Promise<HcodeMigrationPlanResponse>;
  }

  hcodeMigrationGenerate(params: HcodeMigrationGenerateParams) {
    return this.client.request(
      'hcodeMigration/generate',
      params,
    ) as Promise<HcodeMigrationGenerateResponse>;
  }

  // --- HCode: tools / secrets / bot / settings --------------------------------

  hcodeToolsDetect(params: HcodeToolsDetectParams) {
    return this.client.request('hcodeTools/detect', params) as Promise<HcodeToolsDetectResponse>;
  }

  hcodeToolsBuildCommand(params: HcodeToolsBuildCommandParams) {
    return this.client.request(
      'hcodeTools/buildCommand',
      params,
    ) as Promise<HcodeToolsBuildCommandResponse>;
  }

  hcodeSecretsRead(params: HcodeSecretsReadParams) {
    return this.client.request('hcodeSecrets/read', params) as Promise<HcodeSecretsReadResponse>;
  }

  hcodeSecretsWrite(params: HcodeSecretsWriteParams) {
    return this.client.request(
      'hcodeSecrets/write',
      params,
    ) as Promise<HcodeSecretsWriteResponse>;
  }

  hcodeBotConfigRead(params: HcodeBotConfigReadParams) {
    return this.client.request(
      'hcodeBot/config/read',
      params,
    ) as Promise<HcodeBotConfigReadResponse>;
  }

  hcodeBotConfigWrite(params: HcodeBotConfigWriteParams) {
    return this.client.request(
      'hcodeBot/config/write',
      params,
    ) as Promise<HcodeBotConfigWriteResponse>;
  }

  hcodeSettingsRead(params: HcodeSettingsReadParams) {
    return this.client.request('hcodeSettings/read', params) as Promise<HcodeSettingsReadResponse>;
  }
}
