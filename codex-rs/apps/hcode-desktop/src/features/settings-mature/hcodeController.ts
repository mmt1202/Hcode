import { redactProviderConfig } from './security';
import type {
  AppearanceSettings,
  EnvironmentSettings,
  GitSettings,
  HookSettings,
  ModelView,
  PersonalizationSettings,
  SettingsMatureCapabilitySnapshot,
  SettingsMatureCapabilitySource,
  SettingsMatureController,
  SettingsSectionId,
  SettingsSnapshot,
  ShortcutSettings,
  TelemetrySettings,
  UnavailableCapability,
} from './types';

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

interface RuntimeConfig {
  approval_policy?: JsonValue;
  sandbox_mode?: JsonValue;
  analytics?: JsonValue;
  desktop?: { [key: string]: JsonValue } | null;
}

interface ToolDetectionReport {
  tool: string;
  status: 'available' | 'missing';
  detected?: { command: string; resolvedPath: string } | null;
}

interface HcodeRuntimeMethods {
  modelList(params: { limit: number }): Promise<{ data: ModelView[] }>;
  hcodeSecretsRead(params: Record<string, never>): Promise<{ secrets: SettingsSnapshot['secrets'] }>;
  hcodeSecretsWrite(params: { secrets: SettingsSnapshot['secrets'] }): Promise<unknown>;
  hcodeProviderConfigRead(params: Record<string, never>): Promise<SettingsSnapshot['providers']>;
  hcodeProviderConfigWrite(params: { configToml: string }): Promise<{ issues: SettingsSnapshot['providers']['issues'] }>;
  hcodeProviderConfigValidate(params: { configToml: string }): Promise<{ issues: SettingsSnapshot['providers']['issues'] }>;
  configRead(params: { includeLayers?: boolean; cwd?: string | null }): Promise<{ config: RuntimeConfig }>;
  configBatchWrite(params: { edits: Array<{ keyPath: string; value: JsonValue; mergeStrategy: 'replace' | 'upsert' }>; reloadUserConfig?: boolean }): Promise<unknown>;
  hcodeSettingsRead(params: { workspaceRoot: string; candidatePaths?: string[] | null }): Promise<{ toolchainReports: ToolDetectionReport[] }>;
  threadList(params: { cursor?: string | null; limit?: number | null; archived?: boolean | null }): Promise<{ data: unknown[]; nextCursor: string | null }>;
  threadRead(params: { threadId: string; includeTurns?: boolean }): Promise<unknown>;
}

const CAPABILITY_READ_REASON = '真实设置来源读取失败；不会使用本地假数据代替。';
const CONFIG_WRITE_OPTIONS = { mergeStrategy: 'replace' as const };

const DEFAULT_PERSONALIZATION: PersonalizationSettings = {
  emptyState: 'suggestions', responseStyle: 'balanced', showOnboardingHints: true,
  showRecentProjects: true, restoreLastProject: true, celebrateCompletedTasks: true,
};
const DEFAULT_SHORTCUTS: ShortcutSettings = { bindings: [
  { id: 'new-task', command: '新建任务', description: '创建一个空白任务', category: 'general', keys: ['Ctrl', 'N'], defaultKeys: ['Ctrl', 'N'], scope: 'global', editable: true },
  { id: 'send-message', command: '发送消息', description: '发送当前输入', category: 'composer', keys: ['Ctrl', 'Enter'], defaultKeys: ['Ctrl', 'Enter'], scope: 'composer', editable: true },
  { id: 'approve-action', command: '批准操作', description: '批准当前待处理请求', category: 'approval', keys: ['Alt', 'A'], defaultKeys: ['Alt', 'A'], scope: 'workspace', editable: true },
  { id: 'open-settings', command: '打开设置', description: '切换到设置中心', category: 'panels', keys: ['Ctrl', ','], defaultKeys: ['Ctrl', ','], scope: 'global', editable: true },
  { id: 'focus-sidebar', command: '聚焦侧栏', description: '在项目与任务间导航', category: 'navigation', keys: ['Ctrl', 'Shift', 'B'], defaultKeys: ['Ctrl', 'Shift', 'B'], scope: 'global', editable: true },
] };
const DEFAULT_GIT: GitSettings = {
  defaultBranch: 'main', branchPrefix: 'codex/', autoFetch: true, signCommits: false,
  diffLayout: 'unified', reviewBase: 'merge-base', githubCliEnabled: true,
  showCiChecks: true, autoRefreshCi: true,
};
const DEFAULT_ENVIRONMENT: EnvironmentSettings = {
  executionTarget: 'windows', defaultShell: 'powershell', translateWindowsPaths: true,
  remotes: [], toolchains: [], variables: [],
};
const DEFAULT_HOOKS: HookSettings = { projectTrusted: false, hooks: [] };
const LICENSE_CATALOG = {
  productName: 'HCode',
  entries: [
    { id: 'hcode', name: 'HCode / OpenAI Codex', license: 'Apache-2.0', sourcePath: 'LICENSE', homepage: 'https://github.com/openai/codex', notice: 'OpenAI Codex\nCopyright 2025 OpenAI' },
    { id: 'ratatui', name: 'Ratatui-derived components', license: 'MIT', sourcePath: 'NOTICE', homepage: 'https://github.com/ratatui/ratatui', notice: 'Copyright (c) 2016-2022 Florian Dehau\nCopyright (c) 2023-2025 The Ratatui Developers' },
    { id: 'electron-third-party', name: 'Electron / Chromium third-party components', license: 'Multiple open-source licenses', sourcePath: 'LICENSES.chromium.html', homepage: 'https://www.electronjs.org/', notice: '完整第三方许可证文本由 Electron 随安装包生成在 LICENSES.chromium.html。' },
  ],
};
const DEFAULT_TELEMETRY: TelemetrySettings = {
  enabled: false, crashReports: false, performanceMetrics: false, featureUsage: false,
  disclosures: [
    { id: 'crash-reports', label: '崩溃报告', description: '异常类型、调用栈和应用版本。', collected: false, containsContent: false },
    { id: 'performance', label: '性能指标', description: '启动耗时、响应延迟和资源使用。', collected: false, containsContent: false },
    { id: 'feature-usage', label: '功能使用统计', description: '功能启用次数和成功或失败状态。', collected: false, containsContent: false },
  ],
};

function objectValue(value: JsonValue | undefined): Record<string, JsonValue> {
  return value != null && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function booleanValue(value: JsonValue | undefined, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function mergeSetting<T>(defaults: T, value: JsonValue | undefined): T {
  return { ...defaults, ...objectValue(value) } as T;
}

function downloadJson(fileName: string, value: unknown): void {
  const json = JSON.stringify(value, (_key, item: unknown) => typeof item === 'bigint' ? item.toString() : item, 2);
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function pickJsonFile(): Promise<unknown | undefined> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) { resolve(undefined); return; }
      file.text().then((text) => resolve(JSON.parse(text) as unknown), reject);
    };
    input.addEventListener('cancel', () => resolve(undefined), { once: true });
    input.click();
  });
}

function transferObject(value: unknown): Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

type CapabilityKey = Exclude<SettingsSectionId, 'providers' | 'models' | 'secrets'>;

const CAPABILITY_FIELDS: Record<CapabilityKey, keyof SettingsMatureCapabilitySnapshot> = {
  permissions: 'permissions',
  appearance: 'appearance',
  personalization: 'personalization',
  shortcuts: 'shortcuts',
  git: 'git',
  environment: 'environment',
  hooks: 'hooks',
  'data-transfer': 'dataTransfer',
  licenses: 'licenses',
  telemetry: 'telemetry',
};

function unavailableCapabilities(reason: string): Record<CapabilityKey, UnavailableCapability> {
  return Object.fromEntries(Object.keys(CAPABILITY_FIELDS).map((section) => [section, { available: false, reason }])) as Record<CapabilityKey, UnavailableCapability>;
}

function capabilityStatus(snapshot: SettingsMatureCapabilitySnapshot, source: SettingsMatureCapabilitySource): Record<CapabilityKey, UnavailableCapability> {
  const canMutate: Record<CapabilityKey, boolean> = {
    permissions: Boolean(source.savePermissions),
    appearance: Boolean(source.saveAppearance),
    personalization: Boolean(source.savePersonalization),
    shortcuts: Boolean(source.saveShortcuts),
    git: Boolean(source.saveGit),
    environment: Boolean(source.saveEnvironment),
    hooks: Boolean(source.saveHooks),
    'data-transfer': Boolean(source.exportData || source.importData),
    licenses: true,
    telemetry: Boolean(source.saveTelemetry),
  };
  return Object.fromEntries(Object.entries(CAPABILITY_FIELDS).map(([section, field]) => {
    if (snapshot[field] == null) return [section, { available: false, reason: '真实设置来源未返回此分类。' }];
    if (!canMutate[section as CapabilityKey]) return [section, { available: false, reason: '已读取真实设置，但 Runtime 未提供所需操作。', readOnly: true }];
    return [section, { available: true }];
  })) as Record<CapabilityKey, UnavailableCapability>;
}

function createRuntimeCapabilitySource(methods: HcodeRuntimeMethods): SettingsMatureCapabilitySource {
  const write = async (edits: Array<{ keyPath: string; value: JsonValue }>, mergeStrategy: 'replace' | 'upsert' = CONFIG_WRITE_OPTIONS.mergeStrategy) => {
    await methods.configBatchWrite({
      edits: edits.map((edit) => ({ ...edit, mergeStrategy })),
      reloadUserConfig: true,
    });
  };
  const readEnvironment = async (desktop: Record<string, JsonValue>): Promise<EnvironmentSettings> => {
    const environment = mergeSetting(DEFAULT_ENVIRONMENT, desktop.environment);
    const report = await methods.hcodeSettingsRead({ workspaceRoot: '.' }).catch(() => undefined);
    return {
      ...environment,
      remotes: Array.isArray(environment.remotes) ? environment.remotes : [],
      variables: Array.isArray(environment.variables) ? environment.variables : [],
      toolchains: report?.toolchainReports.map((tool) => ({
        id: tool.tool,
        label: tool.tool,
        path: tool.detected?.resolvedPath || '',
        detected: tool.status === 'available',
        source: tool.detected?.command,
      })) ?? [],
    };
  };
  const load = async (): Promise<SettingsMatureCapabilitySnapshot> => {
      const { config } = await methods.configRead({ includeLayers: true });
      const desktop = config.desktop ?? {};
      const permissionValue = objectValue(desktop.permissions);
      const appearanceValue = objectValue(desktop.appearance);
      const shortcutValue = mergeSetting(DEFAULT_SHORTCUTS, desktop.shortcuts);
      const hookValue = mergeSetting(DEFAULT_HOOKS, desktop.hooks);
      const telemetryValue = mergeSetting(DEFAULT_TELEMETRY, desktop.telemetry);
      const analytics = objectValue(config.analytics);
      const telemetry: TelemetrySettings = {
        ...telemetryValue,
        enabled: booleanValue(analytics.enabled, telemetryValue.enabled),
        disclosures: DEFAULT_TELEMETRY.disclosures.map((item) => ({
          ...item,
          collected: item.id === 'crash-reports' ? telemetryValue.crashReports
            : item.id === 'performance' ? telemetryValue.performanceMetrics
              : telemetryValue.featureUsage,
        })),
      };
      return {
        permissions: {
          approvalPolicy: stringValue(config.approval_policy, 'on-request'),
          sandboxMode: stringValue(config.sandbox_mode, 'workspace-write'),
          networkAccess: booleanValue(permissionValue.networkAccess, false),
          writableRoots: Array.isArray(permissionValue.writableRoots) ? permissionValue.writableRoots.filter((item): item is string => typeof item === 'string') : [],
        },
        appearance: {
          theme: stringValue(appearanceValue.theme, 'system') as AppearanceSettings['theme'],
          density: stringValue(appearanceValue.density, 'comfortable') as AppearanceSettings['density'],
          fontSize: typeof appearanceValue.fontSize === 'number' ? appearanceValue.fontSize : 13,
          monospaceFont: stringValue(appearanceValue.monospaceFont, 'Consolas'),
        },
        personalization: mergeSetting(DEFAULT_PERSONALIZATION, desktop.personalization),
        shortcuts: { ...shortcutValue, bindings: Array.isArray(shortcutValue.bindings) ? shortcutValue.bindings : DEFAULT_SHORTCUTS.bindings },
        git: mergeSetting(DEFAULT_GIT, desktop.git),
        environment: await readEnvironment(desktop),
        hooks: { ...hookValue, hooks: Array.isArray(hookValue.hooks) ? hookValue.hooks : [] },
        dataTransfer: { exportFormats: ['json'], importSources: ['hcode'] },
        licenses: LICENSE_CATALOG,
        telemetry,
      };
  };
  return {
    load,
    async savePermissions(settings) {
      await write([
        { keyPath: 'approval_policy', value: settings.approvalPolicy },
        { keyPath: 'sandbox_mode', value: settings.sandboxMode },
        { keyPath: 'desktop.permissions', value: { networkAccess: settings.networkAccess, writableRoots: settings.writableRoots } },
      ]);
      return settings;
    },
    async saveAppearance(settings) {
      await write([{ keyPath: 'desktop.appearance', value: settings as unknown as JsonValue }]);
      return settings;
    },
    async savePersonalization(settings) {
      await write([{ keyPath: 'desktop.personalization', value: settings as unknown as JsonValue }]);
      return settings;
    },
    async saveShortcuts(settings) {
      await write([{ keyPath: 'desktop.shortcuts', value: settings as unknown as JsonValue }]);
      return settings;
    },
    async saveGit(settings) {
      await write([{ keyPath: 'desktop.git', value: settings as unknown as JsonValue }]);
      return settings;
    },
    async saveEnvironment(settings) {
      await write([{ keyPath: 'desktop.environment', value: { ...settings, toolchains: [] } as unknown as JsonValue }]);
      return settings;
    },
    async detectToolchains() {
      const { config } = await methods.configRead({});
      return readEnvironment(config.desktop ?? {});
    },
    async saveHooks(settings) {
      await write([{ keyPath: 'desktop.hooks', value: settings as unknown as JsonValue }]);
      return settings;
    },
    async exportData(request) {
      const warnings: string[] = [];
      const bundle: Record<string, unknown> = { schemaVersion: 1, product: 'HCode', exportedAt: Date.now() };
      let exportedCount = 0;
      if (request.categories.includes('settings')) {
        const settings = await load();
        bundle.settings = settings;
        exportedCount += Object.keys(settings).length;
      }
      if (request.categories.includes('conversations')) {
        const conversations: unknown[] = [];
        let cursor: string | null | undefined;
        let archived = false;
        while (conversations.length < 500) {
          const page = await methods.threadList({ cursor, limit: Math.min(100, 500 - conversations.length), archived });
          for (let index = 0; index < page.data.length; index += 10) {
            const batch = page.data.slice(index, index + 10);
            const histories = await Promise.all(batch.map(async (thread) => {
              const id = transferObject(thread).id;
              return typeof id === 'string' ? methods.threadRead({ threadId: id, includeTurns: true }) : thread;
            }));
            conversations.push(...histories);
          }
          cursor = page.nextCursor;
          if (!cursor) {
            if (archived) break;
            archived = true;
            cursor = undefined;
          }
        }
        bundle.conversations = conversations;
        exportedCount += conversations.length;
        if (conversations.length === 500) warnings.push('会话导出达到 500 项上限。');
      }
      if (request.categories.includes('memories')) warnings.push('当前 Runtime 未提供独立 Memory 导出 API，未导出记忆。');
      if (request.categories.includes('agent-data')) warnings.push('当前 Runtime 未提供外部 Agent 数据导出 API，未导出该分类。');
      const fileName = `hcode-export-${new Date().toISOString().slice(0, 10)}.json`;
      downloadJson(fileName, { ...bundle, warnings });
      return { fileName, exportedCount, warnings };
    },
    async importData(request) {
      const warnings: string[] = [];
      if (request.source !== 'hcode') return { importedCount: 0, warnings: [`当前 Runtime 尚未提供 ${request.source} 导入能力。`] };
      const selected = await pickJsonFile();
      if (selected == null) return { importedCount: 0, warnings: ['已取消导入。'] };
      const bundle = transferObject(selected);
      if (bundle.schemaVersion !== 1 || bundle.product !== 'HCode') throw new Error('所选文件不是受支持的 HCode 导出文件。');
      let importedCount = 0;
      if (request.categories.includes('settings')) {
        const settings = transferObject(bundle.settings);
        const edits: Array<{ keyPath: string; value: JsonValue }> = [];
        const desktopFields = ['appearance', 'personalization', 'shortcuts', 'git', 'environment', 'hooks', 'telemetry'] as const;
        const current = (await methods.configRead({})).config;
        for (const field of desktopFields) {
          const value = settings[field];
          if (value == null) continue;
          if (request.conflictPolicy === 'skip' && current.desktop?.[field] != null) continue;
          const persisted = field === 'environment' ? { ...transferObject(value), toolchains: [] } : value;
          edits.push({ keyPath: `desktop.${field}`, value: persisted as JsonValue });
        }
        const permissions = transferObject(settings.permissions);
        if (typeof permissions.approvalPolicy === 'string' && (request.conflictPolicy !== 'skip' || current.approval_policy == null)) edits.push({ keyPath: 'approval_policy', value: permissions.approvalPolicy });
        if (typeof permissions.sandboxMode === 'string' && (request.conflictPolicy !== 'skip' || current.sandbox_mode == null)) edits.push({ keyPath: 'sandbox_mode', value: permissions.sandboxMode });
        if (Object.keys(permissions).length > 0 && (request.conflictPolicy !== 'skip' || current.desktop?.permissions == null)) edits.push({
          keyPath: 'desktop.permissions',
          value: {
            networkAccess: typeof permissions.networkAccess === 'boolean' ? permissions.networkAccess : false,
            writableRoots: Array.isArray(permissions.writableRoots) ? permissions.writableRoots.filter((item): item is string => typeof item === 'string') : [],
          },
        });
        const telemetry = transferObject(settings.telemetry);
        if (typeof telemetry.enabled === 'boolean' && (request.conflictPolicy !== 'skip' || current.analytics == null)) edits.push({ keyPath: 'analytics.enabled', value: telemetry.enabled });
        if (edits.length > 0) await write(edits, request.conflictPolicy === 'merge' ? 'upsert' : 'replace');
        importedCount += edits.length;
      }
      if (request.categories.includes('conversations')) warnings.push('当前 app-server 没有会话写入 API，未导入会话。');
      if (request.categories.includes('memories')) warnings.push('当前 app-server 没有独立 Memory 导入 API，未导入记忆。');
      if (request.categories.includes('agent-data')) warnings.push('当前 app-server 没有外部 Agent 数据写入 API，未导入该分类。');
      return { importedCount, warnings };
    },
    async saveTelemetry(settings) {
      await write([
        { keyPath: 'analytics.enabled', value: settings.enabled },
        { keyPath: 'desktop.telemetry', value: { crashReports: settings.crashReports, performanceMetrics: settings.performanceMetrics, featureUsage: settings.featureUsage } },
      ]);
      return {
        ...settings,
        disclosures: settings.disclosures.map((item) => ({
          ...item,
          collected: item.id === 'crash-reports' ? settings.crashReports
            : item.id === 'performance' ? settings.performanceMetrics
              : settings.featureUsage,
        })),
      };
    },
  };
}

export function createHcodeSettingsController(methods: HcodeRuntimeMethods, capabilitySource?: SettingsMatureCapabilitySource): SettingsMatureController {
  const settingsSource = capabilitySource ?? createRuntimeCapabilitySource(methods);
  const controller: SettingsMatureController = {
    async load() {
      const [providerResult, modelResult, secretResult, capabilityResult] = await Promise.allSettled([
        methods.hcodeProviderConfigRead({}),
        methods.modelList({ limit: 100 }),
        methods.hcodeSecretsRead({}),
        settingsSource.load(),
      ]);
      const providers = providerResult.status === 'fulfilled'
        ? { ...providerResult.value, configToml: redactProviderConfig(providerResult.value.configToml) }
        : { configToml: '', issues: [] };
      const capabilitySnapshot = capabilityResult.status === 'fulfilled' ? capabilityResult.value : undefined;
      const advancedCapabilities = capabilitySnapshot
        ? capabilityStatus(capabilitySnapshot, settingsSource)
        : unavailableCapabilities(CAPABILITY_READ_REASON);
      return {
        providers,
        models: modelResult.status === 'fulfilled' ? modelResult.value.data : [],
        secrets: secretResult.status === 'fulfilled' ? secretResult.value.secrets : [],
        ...capabilitySnapshot,
        capabilities: {
          providers: providerResult.status === 'fulfilled' ? { available: true } : { available: false, reason: 'Provider 配置读取失败。' },
          models: modelResult.status === 'fulfilled' ? { available: true } : { available: false, reason: '模型目录读取失败。' },
          secrets: secretResult.status === 'fulfilled' ? { available: true } : { available: false, reason: 'Secret 引用读取失败。' },
          ...advancedCapabilities,
        },
      };
    },
    async saveProviderConfig(configToml) {
      const result = await methods.hcodeProviderConfigWrite({ configToml });
      const refreshed = await methods.hcodeProviderConfigRead({});
      return { configToml: redactProviderConfig(refreshed.configToml), issues: result.issues };
    },
    async validateProviderConfig(configToml) {
      const result = await methods.hcodeProviderConfigValidate({ configToml });
      return { configToml: redactProviderConfig(configToml), issues: result.issues };
    },
    async saveSecrets(secrets) {
      await methods.hcodeSecretsWrite({ secrets });
      return (await methods.hcodeSecretsRead({})).secrets;
    },
  };
  if (settingsSource.savePermissions) controller.savePermissions = (settings) => settingsSource.savePermissions!(settings);
  if (settingsSource.saveAppearance) controller.saveAppearance = (settings) => settingsSource.saveAppearance!(settings);
  if (settingsSource.savePersonalization) controller.savePersonalization = (settings) => settingsSource.savePersonalization!(settings);
  if (settingsSource.saveShortcuts) controller.saveShortcuts = (settings) => settingsSource.saveShortcuts!(settings);
  if (settingsSource.resetShortcut) controller.resetShortcut = (bindingId) => settingsSource.resetShortcut!(bindingId);
  if (settingsSource.saveGit) controller.saveGit = (settings) => settingsSource.saveGit!(settings);
  if (settingsSource.saveEnvironment) controller.saveEnvironment = (settings) => settingsSource.saveEnvironment!(settings);
  if (settingsSource.detectToolchains) controller.detectToolchains = () => settingsSource.detectToolchains!();
  if (settingsSource.testRemoteEnvironment) controller.testRemoteEnvironment = (environmentId) => settingsSource.testRemoteEnvironment!(environmentId);
  if (settingsSource.saveHooks) controller.saveHooks = (settings) => settingsSource.saveHooks!(settings);
  if (settingsSource.exportData) controller.exportData = (request) => settingsSource.exportData!(request);
  if (settingsSource.importData) controller.importData = (request) => settingsSource.importData!(request);
  if (settingsSource.revealLicenseSource) controller.revealLicenseSource = (sourcePath) => settingsSource.revealLicenseSource!(sourcePath);
  if (settingsSource.saveTelemetry) controller.saveTelemetry = (settings) => settingsSource.saveTelemetry!(settings);
  if (settingsSource.openTelemetryPolicy) controller.openTelemetryPolicy = () => settingsSource.openTelemetryPolicy!();
  return controller;
}
