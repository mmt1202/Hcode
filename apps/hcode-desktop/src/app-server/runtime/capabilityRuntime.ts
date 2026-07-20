import type { CommandExecParams } from "../../generated/app-server/v2/CommandExecParams";
import type { ConfigValueWriteParams } from "../../generated/app-server/v2/ConfigValueWriteParams";
import type { ExperimentalFeatureEnablementSetParams } from "../../generated/app-server/v2/ExperimentalFeatureEnablementSetParams";
import type { ExternalAgentConfigDetectParams } from "../../generated/app-server/v2/ExternalAgentConfigDetectParams";
import type { ExternalAgentConfigImportParams } from "../../generated/app-server/v2/ExternalAgentConfigImportParams";
import type { FsCopyParams } from "../../generated/app-server/v2/FsCopyParams";
import type { FsCreateDirectoryParams } from "../../generated/app-server/v2/FsCreateDirectoryParams";
import type { FsGetMetadataParams } from "../../generated/app-server/v2/FsGetMetadataParams";
import type { FsRemoveParams } from "../../generated/app-server/v2/FsRemoveParams";
import type { FsReadDirectoryParams } from "../../generated/app-server/v2/FsReadDirectoryParams";
import type { FsReadFileParams } from "../../generated/app-server/v2/FsReadFileParams";
import type { FsUnwatchParams } from "../../generated/app-server/v2/FsUnwatchParams";
import type { FsWatchParams } from "../../generated/app-server/v2/FsWatchParams";
import type { FsWriteFileParams } from "../../generated/app-server/v2/FsWriteFileParams";
import type { FuzzyFileSearchParams } from "../../generated/app-server/FuzzyFileSearchParams";
import type { GetAuthStatusParams } from "../../generated/app-server/GetAuthStatusParams";
import type { GetConversationSummaryParams } from "../../generated/app-server/GetConversationSummaryParams";
import type { GitDiffToRemoteParams } from "../../generated/app-server/GitDiffToRemoteParams";
import type { MarketplaceAddParams } from "../../generated/app-server/v2/MarketplaceAddParams";
import type { MarketplaceRemoveParams } from "../../generated/app-server/v2/MarketplaceRemoveParams";
import type { MarketplaceUpgradeParams } from "../../generated/app-server/v2/MarketplaceUpgradeParams";
import type { McpResourceReadParams } from "../../generated/app-server/v2/McpResourceReadParams";
import type { McpServerOauthLoginParams } from "../../generated/app-server/v2/McpServerOauthLoginParams";
import type { McpServerToolCallParams } from "../../generated/app-server/v2/McpServerToolCallParams";
import type { PluginInstallParams } from "../../generated/app-server/v2/PluginInstallParams";
import type { PluginReadParams } from "../../generated/app-server/v2/PluginReadParams";
import type { PluginUninstallParams } from "../../generated/app-server/v2/PluginUninstallParams";
import type { SkillsConfigWriteParams } from "../../generated/app-server/v2/SkillsConfigWriteParams";
import type { SkillsExtraRootsSetParams } from "../../generated/app-server/v2/SkillsExtraRootsSetParams";
import type { WindowsSandboxSetupStartParams } from "../../generated/app-server/v2/WindowsSandboxSetupStartParams";
import type { AppServerRuntimeController, RuntimeCommandOutputChunk } from "../runtimeTypes";
import { effectiveSkillRoots, saveUserSkillRoots } from "../hcodeSkillRoots";
import { loadDocsIndexJson } from "../docsIndexStore";
import {
  bindRuntimeContext,
  mergeOptionalRequestError,
  optionalRequest,
  unavailableOptionalRequest,
  workspaceRootsParam,
  type RuntimeClient,
  type RuntimeContext,
} from "./runtimeContext";

type CapabilityRuntimeController = Pick<
  AppServerRuntimeController,
  | "writeConfigValue"
  | "refreshCapabilityState"
  | "refreshAccountState"
  | "setExperimentalFeatureEnablement"
  | "startWindowsSandboxSetup"
  | "detectExternalAgentConfig"
  | "importExternalAgentConfig"
  | "readExternalAgentImportHistories"
  | "copyPath"
  | "readFsDirectory"
  | "readFsFile"
  | "readFsMetadata"
  | "createDirectory"
  | "removePath"
  | "watchPath"
  | "unwatchPath"
  | "writeFsFile"
  | "searchFiles"
  | "readAuthStatus"
  | "readConversationSummary"
  | "readGitDiffToRemote"
  | "executeCommand"
  | "readPlugin"
  | "addMarketplace"
  | "removeMarketplace"
  | "upgradeMarketplace"
  | "installPlugin"
  | "uninstallPlugin"
  | "setSkillEnabled"
  | "setSkillsExtraRoots"
  | "reloadMcpServers"
  | "loginMcpServer"
  | "readMcpResource"
  | "runMcpTool"
>;

export function createCapabilityRuntime(context: RuntimeContext): CapabilityRuntimeController {
  const { clientRef, commandOutputHandlersRef, setState, stateRef, workspaceRootRef } = bindRuntimeContext(context);

  const writeConfigValue = async (params: ConfigValueWriteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存配置");
    }

    const workspaceRoot = workspaceRootRef.current;
    const response = await client.configValueWrite(params);
    const config = await client.configRead({ cwd: workspaceRoot, includeLayers: true });
    setState((previous) => ({
      ...previous,
      config,
      lastActionError: null,
    }));
    return response;
  };

  const refreshCapabilityState = async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新能力状态");
    }

    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const docsIndexJson = await loadDocsIndexJson((path) => client.fsReadFile({ path }));
    const [
      mcpServers,
      modelList,
      modelProviderCapabilities,
      apps,
      skills,
      plugins,
      permissionProfiles,
      configRequirements,
      hooks,
      providerConfig,
      providerDefaults,
      docsSummary,
      secrets,
      botStatus,
      botConfig,
      hcodeSettings,
      authStatus,
      gitDiffToRemote,
      externalAgentConfigImportHistories,
      windowsSandboxReadiness,
      experimentalFeatures,
    ] = await Promise.all([
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("model/list", client.modelList({ includeHidden: false, limit: 100 })),
      optionalRequest("modelProvider/capabilities/read", client.modelProviderCapabilitiesRead({})),
      optionalRequest("app/list", client.appList({ forceRefetch: true, limit: 50, threadId })),
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
      optionalRequest("permissionProfile/list", client.permissionProfileList({ cursor: null, cwd: workspaceRoot, limit: 100 })),
      optionalRequest("configRequirements/read", client.configRequirementsRead()),
      optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
      optionalRequest("hcodeProvider/config/read", client.hcodeProviderConfigRead({})),
      optionalRequest("hcodeProvider/defaults/list", client.hcodeProviderDefaultsList({ limit: 50 })),
      docsIndexJson
        ? optionalRequest(
            "hcodeDocs/index/summary",
            client.hcodeDocsIndexSummary({ indexJson: docsIndexJson }),
          )
        : unavailableOptionalRequest("hcodeDocs/index/summary", "尚未导入 OpenHarmony docs index"),
      optionalRequest("hcodeSecrets/read", client.hcodeSecretsRead({})),
      optionalRequest("hcodeBot/status/read", client.hcodeBotStatusRead({})),
      optionalRequest("hcodeBot/config/read", client.hcodeBotConfigRead({})),
      workspaceRoot
        ? optionalRequest(
            "hcodeSettings/read",
            client.hcodeSettingsRead({ candidatePaths: null, workspaceRoot }),
          )
        : unavailableOptionalRequest("hcodeSettings/read", "未选择工作区，无法读取 HCode 工具链设置"),
      optionalRequest("getAuthStatus", client.getAuthStatus({ includeToken: false, refreshToken: false })),
      workspaceRoot
        ? optionalRequest("gitDiffToRemote", client.gitDiffToRemote({ cwd: workspaceRoot }))
        : unavailableOptionalRequest("gitDiffToRemote", "未选择工作区，无法读取 Git diff"),
      optionalRequest("externalAgentConfig/import/readHistories", client.externalAgentConfigImportReadHistories()),
      optionalRequest("windowsSandbox/readiness", client.windowsSandboxReadiness()),
      optionalRequest("experimentalFeature/list", client.experimentalFeatureList({ cursor: null, limit: 100, threadId })),
    ]);

    setState((previous) => ({
      ...previous,
      apps: apps.data ?? previous.apps,
      configRequirements: configRequirements.data ?? previous.configRequirements,
      errors: [
        mcpServers,
        modelList,
        modelProviderCapabilities,
        apps,
        skills,
        plugins,
        permissionProfiles,
        configRequirements,
        hooks,
        providerConfig,
        providerDefaults,
        docsSummary,
        secrets,
        botStatus,
        botConfig,
        hcodeSettings,
        authStatus,
        gitDiffToRemote,
        externalAgentConfigImportHistories,
        windowsSandboxReadiness,
        experimentalFeatures,
      ].reduce(mergeOptionalRequestError, previous.errors),
      authStatus: authStatus.data ?? previous.authStatus,
      botConfig: botConfig.data ?? previous.botConfig,
      botStatus: botStatus.data ?? previous.botStatus,
      docsSummary: docsSummary.data ?? previous.docsSummary,
      experimentalFeatures: experimentalFeatures.data ?? previous.experimentalFeatures,
      externalAgentConfigImportHistories: externalAgentConfigImportHistories.data ?? previous.externalAgentConfigImportHistories,
      gitDiffToRemote: gitDiffToRemote.data ?? previous.gitDiffToRemote,
      hcodeSettings: hcodeSettings.data ?? previous.hcodeSettings,
      hooks: hooks.data ?? previous.hooks,
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      modelList: modelList.data ?? previous.modelList,
      modelProviderCapabilities: modelProviderCapabilities.data ?? previous.modelProviderCapabilities,
      permissionProfiles: permissionProfiles.data ?? previous.permissionProfiles,
      plugins: plugins.data ?? previous.plugins,
      providerConfig: providerConfig.data ?? previous.providerConfig,
      providerDefaults: providerDefaults.data ?? previous.providerDefaults,
      secrets: secrets.data ?? previous.secrets,
      skills: skills.data ?? previous.skills,
      windowsSandboxReadiness: windowsSandboxReadiness.data ?? previous.windowsSandboxReadiness,
    }));
  };

  const refreshAccountState = async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新账户状态");
    }

    const [account, accountRateLimits, accountUsage] = await Promise.all([
      optionalRequest("account/read", client.accountRead({ refreshToken: false })),
      optionalRequest("account/rateLimits/read", client.accountRateLimitsRead()),
      optionalRequest("account/usage/read", client.accountUsageRead()),
    ]);

    setState((previous) => ({
      ...previous,
      account: account.data ?? previous.account,
      accountRateLimits: accountRateLimits.data ?? previous.accountRateLimits,
      accountUsage: accountUsage.data ?? previous.accountUsage,
      errors: [account, accountRateLimits, accountUsage].reduce(mergeOptionalRequestError, previous.errors),
      lastActionError: null,
    }));
  };

  const setExperimentalFeatureEnablement = async (params: ExperimentalFeatureEnablementSetParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存实验功能");
    }

    const response = await client.experimentalFeatureEnablementSet(params);
    const experimentalFeatures = await optionalRequest(
      "experimentalFeature/list",
      client.experimentalFeatureList({
        cursor: null,
        limit: 100,
        threadId: stateRef.current?.selectedThreadId ?? null,
      }),
    );

    setState((previous) => ({
      ...previous,
      errors: mergeOptionalRequestError(previous.errors, experimentalFeatures),
      experimentalFeatures: experimentalFeatures.data ?? previous.experimentalFeatures,
      lastActionError: null,
    }));

    return response;
  };

  const startWindowsSandboxSetup = async (params: WindowsSandboxSetupStartParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法启动 Windows sandbox 设置");
    }

    const response = await client.windowsSandboxSetupStart(params);
    const windowsSandboxReadiness = await optionalRequest(
      "windowsSandbox/readiness",
      client.windowsSandboxReadiness(),
    );

    setState((previous) => ({
      ...previous,
      errors: mergeOptionalRequestError(previous.errors, windowsSandboxReadiness),
      lastActionError: null,
      windowsSandboxReadiness: windowsSandboxReadiness.data ?? previous.windowsSandboxReadiness,
    }));

    return response;
  };

  const detectExternalAgentConfig = async (params: ExternalAgentConfigDetectParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法检测外部 AI 应用配置");
    }

    const response = await client.externalAgentConfigDetect(params);
    setState((previous) => ({
      ...previous,
      externalAgentConfigDetection: response,
      lastActionError: null,
    }));
    return response;
  };

  const importExternalAgentConfig = async (params: ExternalAgentConfigImportParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法导入外部 AI 应用配置");
    }

    const response = await client.externalAgentConfigImport(params);
    setState((previous) => ({
      ...previous,
      externalAgentConfigImportStatus: { completed: false, importId: response.importId, itemTypeResults: [] },
      lastActionError: null,
    }));

    const histories = await optionalRequest(
      "externalAgentConfig/import/readHistories",
      client.externalAgentConfigImportReadHistories(),
    );
    setState((previous) => ({
      ...previous,
      errors: mergeOptionalRequestError(previous.errors, histories),
      externalAgentConfigImportHistories: histories.data ?? previous.externalAgentConfigImportHistories,
      lastActionError: null,
    }));
    return response;
  };

  const readExternalAgentImportHistories = async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取导入历史");
    }

    const response = await client.externalAgentConfigImportReadHistories();
    setState((previous) => ({
      ...previous,
      externalAgentConfigImportHistories: response,
      lastActionError: null,
    }));
    return response;
  };

  const copyPath = async (params: FsCopyParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法复制路径");
    }

    return client.fsCopy(params);
  };

  const readFsDirectory = async (params: FsReadDirectoryParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取目录");
    }

    return client.fsReadDirectory(params);
  };

  const readFsFile = async (params: FsReadFileParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取文件");
    }

    return client.fsReadFile(params);
  };

  const readFsMetadata = async (params: FsGetMetadataParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取文件元数据");
    }

    return client.fsGetMetadata(params);
  };

  const createDirectory = async (params: FsCreateDirectoryParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法创建目录");
    }

    return client.fsCreateDirectory(params);
  };

  const removePath = async (params: FsRemoveParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法删除路径");
    }

    return client.fsRemove(params);
  };

  const watchPath = async (params: FsWatchParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法监听路径");
    }

    return client.fsWatch(params);
  };

  const unwatchPath = async (params: FsUnwatchParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法停止监听路径");
    }

    return client.fsUnwatch(params);
  };

  const writeFsFile = async (params: FsWriteFileParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法写入文件");
    }

    return client.fsWriteFile(params);
  };

  const searchFiles = async (params: FuzzyFileSearchParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法搜索文件");
    }

    return client.fuzzyFileSearch(params);
  };

  const readAuthStatus = async (params: GetAuthStatusParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 auth 状态");
    }

    const response = await client.getAuthStatus(params);
    setState((previous) => ({
      ...previous,
      authStatus: response,
      lastActionError: null,
    }));
    return response;
  };

  const readConversationSummary = async (params: GetConversationSummaryParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取会话摘要");
    }

    return client.getConversationSummary(params);
  };

  const readGitDiffToRemote = async (params: GitDiffToRemoteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 Git diff");
    }

    const response = await client.gitDiffToRemote(params);
    setState((previous) => ({
      ...previous,
      gitDiffToRemote: response,
      lastActionError: null,
    }));
    return response;
  };

  const executeCommand = async (params: CommandExecParams, onOutput?: (chunk: RuntimeCommandOutputChunk) => void) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法执行命令");
    }

    const processId = onOutput ? params.processId ?? `hcode-command-${crypto.randomUUID()}` : null;
    const stdout: string[] = [];
    const stderr: string[] = [];
    const decoders = { stderr: new TextDecoder(), stdout: new TextDecoder() };
    if (processId && onOutput) {
      commandOutputHandlersRef.current.set(processId, (notification) => {
        const bytes = Uint8Array.from(atob(notification.deltaBase64), (character) => character.charCodeAt(0));
        const text = decoders[notification.stream].decode(bytes, { stream: true });
        (notification.stream === "stdout" ? stdout : stderr).push(text);
        onOutput({ capReached: notification.capReached, stream: notification.stream, text });
      });
    }

    try {
      const response = await client.commandExec(onOutput ? { ...params, processId, streamStdoutStderr: true } : params);
      const stdoutTail = onOutput ? decoders.stdout.decode() : "";
      const stderrTail = onOutput ? decoders.stderr.decode() : "";
      if (stdoutTail) stdout.push(stdoutTail);
      if (stderrTail) stderr.push(stderrTail);
      setState((previous) => ({
        ...previous,
        lastActionError: null,
      }));
      return onOutput ? { ...response, stderr: stderr.join("") || response.stderr, stdout: stdout.join("") || response.stdout } : response;
    } catch (error) {
      setState((previous) => ({
        ...previous,
        lastActionError: error instanceof Error ? error.message : "命令执行失败",
      }));
      throw error;
    } finally {
      if (processId) commandOutputHandlersRef.current.delete(processId);
    }
  };

  const readPlugin = async (params: PluginReadParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 plugin");
    }

    return client.pluginRead(params);
  };

  const refreshPluginsAfterMarketplaceChange = async (client: RuntimeClient) => {
    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [plugins, mcpServers, skills, apps, hooks] = await Promise.all([
      optionalRequest(
        "plugin/list",
        client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null }),
      ),
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest("app/list", client.appList({ forceRefetch: true, limit: 50, threadId })),
      optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
    ]);
    setState((previous) => ({
      ...previous,
      apps: apps.data ?? previous.apps,
      errors: [plugins, mcpServers, skills, apps, hooks].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hooks: hooks.data ?? previous.hooks,
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      plugins: plugins.data ?? previous.plugins,
      skills: skills.data ?? previous.skills,
    }));
  };

  const addMarketplace = async (params: MarketplaceAddParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法添加 marketplace");
    }

    const response = await client.marketplaceAdd(params);
    await refreshPluginsAfterMarketplaceChange(client);
    return response;
  };

  const removeMarketplace = async (params: MarketplaceRemoveParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法移除 marketplace");
    }

    const response = await client.marketplaceRemove(params);
    await refreshPluginsAfterMarketplaceChange(client);
    return response;
  };

  const upgradeMarketplace = async (params: MarketplaceUpgradeParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法升级 marketplace");
    }

    const response = await client.marketplaceUpgrade(params);
    await refreshPluginsAfterMarketplaceChange(client);
    return response;
  };

  const installPlugin = async (params: PluginInstallParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法安装 plugin");
    }

    const response = await client.pluginInstall(params);
    await refreshPluginsAfterMarketplaceChange(client);

    return response;
  };

  const uninstallPlugin = async (params: PluginUninstallParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法卸载 plugin");
    }

    const response = await client.pluginUninstall(params);
    await refreshPluginsAfterMarketplaceChange(client);

    return response;
  };

  const setSkillEnabled = async (params: SkillsConfigWriteParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 skill 配置");
    }

    const response = await client.skillsConfigWrite(params);
    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [skills, mcpServers, plugins, hooks] = await Promise.all([
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
      optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
    ]);

    setState((previous) => ({
      ...previous,
      errors: [skills, mcpServers, plugins, hooks].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hooks: hooks.data ?? previous.hooks,
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      plugins: plugins.data ?? previous.plugins,
      skills: skills.data ?? previous.skills,
    }));

    return response;
  };

  const setSkillsExtraRoots = async (params: SkillsExtraRootsSetParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法保存 skill roots");
    }

    const userRoots = saveUserSkillRoots(params.extraRoots);
    const response = await client.skillsExtraRootsSet({
      extraRoots: effectiveSkillRoots(
        stateRef.current?.connection.desktopRuntime?.hcodeSkillsRoot,
        userRoots,
      ),
    });
    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [skills, mcpServers, plugins, hooks] = await Promise.all([
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
      optionalRequest("hooks/list", client.hooksList({ cwds: workspaceRoots })),
    ]);

    setState((previous) => ({
      ...previous,
      errors: [skills, mcpServers, plugins, hooks].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      hooks: hooks.data ?? previous.hooks,
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      plugins: plugins.data ?? previous.plugins,
      skills: skills.data ?? previous.skills,
    }));

    return response;
  };

  const reloadMcpServers = async () => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法刷新 MCP server");
    }

    const response = await client.mcpServerReload();
    const workspaceRoot = workspaceRootRef.current;
    const workspaceRoots = workspaceRootsParam(workspaceRoot);
    const threadId = stateRef.current?.selectedThreadId ?? null;
    const [mcpServers, skills, plugins, apps] = await Promise.all([
      optionalRequest(
        "mcpServerStatus/list",
        client.mcpServerStatusList({ detail: "full", limit: 50, threadId }),
      ),
      optionalRequest("skills/list", client.skillsList({ cwds: workspaceRoots, forceReload: true })),
      optionalRequest("plugin/list", client.pluginList({ cwds: workspaceRoot ? [workspaceRoot] : null, marketplaceKinds: null })),
      optionalRequest("app/list", client.appList({ forceRefetch: true, limit: 50, threadId })),
    ]);

    setState((previous) => ({
      ...previous,
      apps: apps.data ?? previous.apps,
      errors: [mcpServers, skills, plugins, apps].reduce(
        mergeOptionalRequestError,
        previous.errors,
      ),
      lastActionError: null,
      mcpServers: mcpServers.data ?? previous.mcpServers,
      plugins: plugins.data ?? previous.plugins,
      skills: skills.data ?? previous.skills,
    }));

    return response;
  };

  const loginMcpServer = async (params: McpServerOauthLoginParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法启动 MCP OAuth");
    }

    return client.mcpServerOauthLogin(params);
  };

  const readMcpResource = async (params: McpResourceReadParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法读取 MCP resource");
    }

    return client.mcpServerResourceRead(params);
  };

  const runMcpTool = async (params: McpServerToolCallParams) => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("app-server 未连接，无法调用 MCP tool");
    }

    return client.mcpServerToolCall(params);
  };

  return {
    writeConfigValue,
    refreshCapabilityState,
    refreshAccountState,
    setExperimentalFeatureEnablement,
    startWindowsSandboxSetup,
    detectExternalAgentConfig,
    importExternalAgentConfig,
    readExternalAgentImportHistories,
    copyPath,
    readFsDirectory,
    readFsFile,
    readFsMetadata,
    createDirectory,
    removePath,
    watchPath,
    unwatchPath,
    writeFsFile,
    searchFiles,
    readAuthStatus,
    readConversationSummary,
    readGitDiffToRemote,
    executeCommand,
    readPlugin,
    addMarketplace,
    removeMarketplace,
    upgradeMarketplace,
    installPlugin,
    uninstallPlugin,
    setSkillEnabled,
    setSkillsExtraRoots,
    reloadMcpServers,
    loginMcpServer,
    readMcpResource,
    runMcpTool,
  };
}
