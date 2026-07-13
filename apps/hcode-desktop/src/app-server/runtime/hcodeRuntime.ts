import type { HcodeBotControlParams } from "../../generated/app-server/v2/HcodeBotControlParams";
import type { HcodeDiagnosticsSummarizeParams } from "../../generated/app-server/v2/HcodeDiagnosticsSummarizeParams";
import type { HcodeDocsSearchParams } from "../../generated/app-server/v2/HcodeDocsSearchParams";
import type { HcodeMigrationGenerateParams } from "../../generated/app-server/v2/HcodeMigrationGenerateParams";
import type { HcodeMigrationPlanParams } from "../../generated/app-server/v2/HcodeMigrationPlanParams";
import type { HcodeProjectAnalyzeParams } from "../../generated/app-server/v2/HcodeProjectAnalyzeParams";
import type { HcodeProviderRecommendParams } from "../../generated/app-server/v2/HcodeProviderRecommendParams";
import type { HcodeSecretValueDeleteParams } from "../../generated/app-server/v2/HcodeSecretValueDeleteParams";
import type { HcodeSecretValueStatusParams } from "../../generated/app-server/v2/HcodeSecretValueStatusParams";
import type { HcodeSecretValueWriteParams } from "../../generated/app-server/v2/HcodeSecretValueWriteParams";
import type { HcodeSecretsWriteParams } from "../../generated/app-server/v2/HcodeSecretsWriteParams";
import type { HcodeToolsBuildCommandParams } from "../../generated/app-server/v2/HcodeToolsBuildCommandParams";
import type { HcodeToolsDetectParams } from "../../generated/app-server/v2/HcodeToolsDetectParams";
import type { AppServerRuntimeController } from "../runtimeTypes";
import {
  bindRuntimeContext,
  mergeOptionalRequestError,
  optionalRequest,
  unavailableOptionalRequest,
  type RuntimeContext,
} from "./runtimeContext";

type HcodeRuntimeController = Pick<
  AppServerRuntimeController,
  | "saveBotConfig"
  | "controlBot"
  | "saveProviderConfig"
  | "validateProviderConfig"
  | "saveSecrets"
  | "saveSecretValue"
  | "deleteSecretValue"
  | "readSecretValueStatus"
  | "recommendProvider"
  | "analyzeProject"
  | "planMigration"
  | "generateMigration"
  | "searchDocs"
  | "summarizeDiagnostics"
  | "detectHcodeTools"
  | "buildHcodeToolCommand"
>;

export function createHcodeRuntime(context: RuntimeContext): HcodeRuntimeController {
  const { clientRef, setState, workspaceRootRef } = bindRuntimeContext(context);

  const saveBotConfig = async (configToml: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 Bot 配置");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeBotConfigWrite({ configToml });
    const botConfig = await client.hcodeBotConfigRead({});
    const botStatus = await optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({}));
    const settings = await (workspaceRoot
      ? optionalRequest(
          "hcodeSettings/read",
          client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
        )
      : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"));

    setState((previous) => ({
      ...previous,
      botConfig,
      botStatus: botStatus.data ?? previous.botStatus,
      errors: mergeOptionalRequestError(
        mergeOptionalRequestError(previous.errors, settings),
        botStatus,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
    }));

    return response;
  };

  const controlBot = async (params: HcodeBotControlParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法控制 Bot");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeBotControl(params);
    const [botConfig, settings, secrets] = await Promise.all([
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
    ]);
    setState((previous) => ({
      ...previous,
      botConfig: botConfig.data ?? previous.botConfig,
      botStatus: response.status,
      errors: [botConfig, settings, secrets].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      secrets: secrets.data ?? previous.secrets,
    }));
    return response;
  };

  const saveProviderConfig = async (configToml: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 provider 配置");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeProviderConfigWrite({ configToml });
    const [
      providerConfig,
      providerDefaults,
      modelList,
      modelProviderCapabilities,
      secrets,
      settings,
      config,
    ] = await Promise.all([
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeProvider/defaults/list", client.hcodeProviderDefaultsList({ limit: 50 })),
      optionalRequest("model/list", client.modelList({ includeHidden: false, limit: 100 })),
      optionalRequest(
        "modelProvider/capabilities/read",
        client.modelProviderCapabilitiesRead({}),
      ),
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
      optionalRequest("config/read", client.configRead({ cwd: workspaceRoot, includeLayers: true })),
    ]);

    setState((previous) => ({
      ...previous,
      config: config.data ?? previous.config,
      errors: [
        providerConfig,
        providerDefaults,
        modelList,
        modelProviderCapabilities,
        secrets,
        settings,
        config,
      ].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      modelList: modelList.data ?? previous.modelList,
      modelProviderCapabilities: modelProviderCapabilities.data ?? previous.modelProviderCapabilities,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      providerDefaults: providerDefaults.data ?? previous.providerDefaults,
      secrets: secrets.data ?? previous.secrets,
    }));

    return response;
  };

  const validateProviderConfig = async (configToml: string) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法校验 provider 配置");
    }

    const response = await client.hcodeProviderConfigValidate({ configToml });
    setState((previous) => ({
      ...previous,
      lastActionError: null,
    }));
    return response;
  };

  const saveSecrets = async (params: HcodeSecretsWriteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 HCode secrets");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeSecretsWrite(params);
    const [secrets, providerConfig, botConfig, settings] = await Promise.all([
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
    ]);

    setState((previous) => ({
      ...previous,
      botConfig: botConfig.data ?? previous.botConfig,
      errors: [secrets, providerConfig, botConfig, settings].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      secrets: secrets.data ?? previous.secrets,
    }));

    return response;
  };

  const saveSecretValue = async (params: HcodeSecretValueWriteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 HCode secret value");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeSecretValueWrite(params);
    const [secrets, providerConfig, botStatus, botConfig, settings] = await Promise.all([
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({})),
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
    ]);

    setState((previous) => ({
      ...previous,
      botConfig: botConfig.data ?? previous.botConfig,
      botStatus: botStatus.data ?? previous.botStatus,
      errors: [secrets, providerConfig, botStatus, botConfig, settings].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      secrets: secrets.data ?? previous.secrets,
    }));

    return response;
  };

  const deleteSecretValue = async (params: HcodeSecretValueDeleteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法删除 HCode secret value");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.hcodeSecretValueDelete(params);
    const [secrets, providerConfig, botStatus, botConfig, settings] = await Promise.all([
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({})),
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
    ]);

    setState((previous) => ({
      ...previous,
      botConfig: botConfig.data ?? previous.botConfig,
      botStatus: botStatus.data ?? previous.botStatus,
      errors: [secrets, providerConfig, botStatus, botConfig, settings].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hcodeSettings: settings.data ?? previous.hcodeSettings,
      lastActionError: null,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      secrets: secrets.data ?? previous.secrets,
    }));

    return response;
  };

  const readSecretValueStatus = async (params: HcodeSecretValueStatusParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 HCode secret value 状态");
    }

    return client.hcodeSecretValueStatus(params);
  };

  const recommendProvider = async (params: HcodeProviderRecommendParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法推荐 provider");
    }

    return client.hcodeProviderRecommend(params);
  };

  const analyzeProject = async (params: HcodeProjectAnalyzeParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法分析项目");
    }

    return client.hcodeProjectAnalyze(params);
  };

  const planMigration = async (params: HcodeMigrationPlanParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法生成迁移规划");
    }

    return client.hcodeMigrationPlan(params);
  };

  const generateMigration = async (params: HcodeMigrationGenerateParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法生成迁移骨架");
    }

    return client.hcodeMigrationGenerate(params);
  };

  const searchDocs = async (params: HcodeDocsSearchParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法搜索 OpenHarmony docs");
    }

    return client.hcodeDocsSearch(params);
  };

  const summarizeDiagnostics = async (params: HcodeDiagnosticsSummarizeParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法汇总诊断");
    }

    return client.hcodeDiagnosticsSummarize(params);
  };

  const detectHcodeTools = async (params: HcodeToolsDetectParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法检测 HCode 工具链");
    }

    return client.hcodeToolsDetect(params);
  };

  const buildHcodeToolCommand = async (params: HcodeToolsBuildCommandParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法生成工具命令");
    }

    return client.hcodeToolsBuildCommand(params);
  };

  return {
    saveBotConfig,
    controlBot,
    saveProviderConfig,
    validateProviderConfig,
    saveSecrets,
    saveSecretValue,
    deleteSecretValue,
    readSecretValueStatus,
    recommendProvider,
    analyzeProject,
    planMigration,
    generateMigration,
    searchDocs,
    summarizeDiagnostics,
    detectHcodeTools,
    buildHcodeToolCommand,
  };
}

