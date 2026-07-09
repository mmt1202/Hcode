import { createJsonRpcClient } from "./jsonRpc";
import { appServerMethods } from "./methods";
import type { JsonRpcTransport } from "./transport";
import type { ClientInfo } from "../generated/app-server/ClientInfo";
import type { InitializeCapabilities } from "../generated/app-server/InitializeCapabilities";
import type { InitializeParams } from "../generated/app-server/InitializeParams";
import type { InitializeResponse } from "../generated/app-server/InitializeResponse";
import type { ConfigReadParams } from "../generated/app-server/v2/ConfigReadParams";
import type { ConfigReadResponse } from "../generated/app-server/v2/ConfigReadResponse";
import type { HcodeDiagnosticsSummarizeParams } from "../generated/app-server/v2/HcodeDiagnosticsSummarizeParams";
import type { HcodeDiagnosticsSummarizeResponse } from "../generated/app-server/v2/HcodeDiagnosticsSummarizeResponse";
import type { HcodeDocsIndexSummaryParams } from "../generated/app-server/v2/HcodeDocsIndexSummaryParams";
import type { HcodeDocsIndexSummaryResponse } from "../generated/app-server/v2/HcodeDocsIndexSummaryResponse";
import type { HcodeDocsSearchParams } from "../generated/app-server/v2/HcodeDocsSearchParams";
import type { HcodeDocsSearchResponse } from "../generated/app-server/v2/HcodeDocsSearchResponse";
import type { HcodeMigrationPlanParams } from "../generated/app-server/v2/HcodeMigrationPlanParams";
import type { HcodeMigrationPlanResponse } from "../generated/app-server/v2/HcodeMigrationPlanResponse";
import type { HcodeProjectAnalyzeParams } from "../generated/app-server/v2/HcodeProjectAnalyzeParams";
import type { HcodeProjectAnalyzeResponse } from "../generated/app-server/v2/HcodeProjectAnalyzeResponse";
import type { HcodeBotConfigReadParams } from "../generated/app-server/v2/HcodeBotConfigReadParams";
import type { HcodeBotConfigReadResponse } from "../generated/app-server/v2/HcodeBotConfigReadResponse";
import type { HcodeBotConfigWriteParams } from "../generated/app-server/v2/HcodeBotConfigWriteParams";
import type { HcodeBotConfigWriteResponse } from "../generated/app-server/v2/HcodeBotConfigWriteResponse";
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
import type { HcodeSettingsReadParams } from "../generated/app-server/v2/HcodeSettingsReadParams";
import type { HcodeSettingsReadResponse } from "../generated/app-server/v2/HcodeSettingsReadResponse";
import type { ListMcpServerStatusParams } from "../generated/app-server/v2/ListMcpServerStatusParams";
import type { ListMcpServerStatusResponse } from "../generated/app-server/v2/ListMcpServerStatusResponse";
import type { PluginListParams } from "../generated/app-server/v2/PluginListParams";
import type { PluginListResponse } from "../generated/app-server/v2/PluginListResponse";
import type { SkillsListParams } from "../generated/app-server/v2/SkillsListParams";
import type { SkillsListResponse } from "../generated/app-server/v2/SkillsListResponse";
import type { ThreadListParams } from "../generated/app-server/v2/ThreadListParams";
import type { ThreadListResponse } from "../generated/app-server/v2/ThreadListResponse";
import type { ThreadReadParams } from "../generated/app-server/v2/ThreadReadParams";
import type { ThreadReadResponse } from "../generated/app-server/v2/ThreadReadResponse";
import type { ThreadStartParams } from "../generated/app-server/v2/ThreadStartParams";
import type { ThreadStartResponse } from "../generated/app-server/v2/ThreadStartResponse";
import type { TurnSteerParams } from "../generated/app-server/v2/TurnSteerParams";
import type { TurnSteerResponse } from "../generated/app-server/v2/TurnSteerResponse";
import type { TurnStartParams } from "../generated/app-server/v2/TurnStartParams";
import type { TurnStartResponse } from "../generated/app-server/v2/TurnStartResponse";

export function createRuntimeClient(transport: JsonRpcTransport) {
  const rpc = createJsonRpcClient(transport);

  return {
    configRead(params: ConfigReadParams) {
      return rpc.request<ConfigReadParams, ConfigReadResponse>(appServerMethods.configRead, params);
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
    hcodeSecretsRead(params: HcodeSecretsReadParams) {
      return rpc.request<HcodeSecretsReadParams, HcodeSecretsReadResponse>(appServerMethods.hcodeSecretsRead, params);
    },
    hcodeBotConfigRead(params: HcodeBotConfigReadParams) {
      return rpc.request<HcodeBotConfigReadParams, HcodeBotConfigReadResponse>(appServerMethods.hcodeBotConfigRead, params);
    },
    hcodeBotConfigWrite(params: HcodeBotConfigWriteParams) {
      return rpc.request<HcodeBotConfigWriteParams, HcodeBotConfigWriteResponse>(appServerMethods.hcodeBotConfigWrite, params);
    },
    hcodeSettingsRead(params: HcodeSettingsReadParams) {
      return rpc.request<HcodeSettingsReadParams, HcodeSettingsReadResponse>(appServerMethods.hcodeSettingsRead, params);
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
    mcpServerStatusList(params: ListMcpServerStatusParams) {
      return rpc.request<ListMcpServerStatusParams, ListMcpServerStatusResponse>(appServerMethods.mcpServerStatusList, params);
    },
    pluginList(params: PluginListParams) {
      return rpc.request<PluginListParams, PluginListResponse>(appServerMethods.pluginList, params);
    },
    skillsList(params: SkillsListParams) {
      return rpc.request<SkillsListParams, SkillsListResponse>(appServerMethods.skillsList, params);
    },
    subscribe: rpc.subscribe,
    respond<TResult>(id: number | string, result: TResult) {
      rpc.respond(id, result);
    },
    threadList(params: ThreadListParams) {
      return rpc.request<ThreadListParams, ThreadListResponse>(appServerMethods.threadList, params);
    },
    threadRead(params: ThreadReadParams) {
      return rpc.request<ThreadReadParams, ThreadReadResponse>(appServerMethods.threadRead, params);
    },
    threadStart(params: ThreadStartParams) {
      return rpc.request<ThreadStartParams, ThreadStartResponse>(appServerMethods.threadStart, params);
    },
    turnSteer(params: TurnSteerParams) {
      return rpc.request<TurnSteerParams, TurnSteerResponse>(appServerMethods.turnSteer, params);
    },
    turnStart(params: TurnStartParams) {
      return rpc.request<TurnStartParams, TurnStartResponse>(appServerMethods.turnStart, params);
    },
  };
}
