import { createJsonRpcClient } from "../../app-server/jsonRpc";
import { appServerMethods } from "../../app-server/methods";
import type { JsonRpcTransport } from "../../app-server/transport";
import type { HcodeDiagnosticsSummarizeParams } from "../../generated/app-server/v2/HcodeDiagnosticsSummarizeParams";
import type { HcodeDiagnosticsSummarizeResponse } from "../../generated/app-server/v2/HcodeDiagnosticsSummarizeResponse";
import type { HcodeDocsSearchParams } from "../../generated/app-server/v2/HcodeDocsSearchParams";
import type { HcodeDocsSearchResponse } from "../../generated/app-server/v2/HcodeDocsSearchResponse";
import type { HcodeMigrationPlanParams } from "../../generated/app-server/v2/HcodeMigrationPlanParams";
import type { HcodeMigrationPlanResponse } from "../../generated/app-server/v2/HcodeMigrationPlanResponse";
import type { HcodeProjectAnalyzeParams } from "../../generated/app-server/v2/HcodeProjectAnalyzeParams";
import type { HcodeProjectAnalyzeResponse } from "../../generated/app-server/v2/HcodeProjectAnalyzeResponse";
import type { HcodeProviderConfigReadParams } from "../../generated/app-server/v2/HcodeProviderConfigReadParams";
import type { HcodeProviderConfigReadResponse } from "../../generated/app-server/v2/HcodeProviderConfigReadResponse";

export function createHcodeProviderClient(transport: JsonRpcTransport) {
  const rpc = createJsonRpcClient(transport);

  return {
    analyzeProject(params: HcodeProjectAnalyzeParams) {
      return rpc.request<HcodeProjectAnalyzeParams, HcodeProjectAnalyzeResponse>(
        appServerMethods.hcodeProjectAnalyze,
        params,
      );
    },
    planMigration(params: HcodeMigrationPlanParams) {
      return rpc.request<HcodeMigrationPlanParams, HcodeMigrationPlanResponse>(
        appServerMethods.hcodeMigrationPlan,
        params,
      );
    },
    readProviderConfig(params: HcodeProviderConfigReadParams) {
      return rpc.request<
        HcodeProviderConfigReadParams,
        HcodeProviderConfigReadResponse
      >(appServerMethods.hcodeProviderConfigRead, params);
    },
    searchDocs(params: HcodeDocsSearchParams) {
      return rpc.request<HcodeDocsSearchParams, HcodeDocsSearchResponse>(
        appServerMethods.hcodeDocsSearch,
        params,
      );
    },
    summarizeDiagnostics(params: HcodeDiagnosticsSummarizeParams) {
      return rpc.request<
        HcodeDiagnosticsSummarizeParams,
        HcodeDiagnosticsSummarizeResponse
      >(appServerMethods.hcodeDiagnosticsSummarize, params);
    },
  };
}
