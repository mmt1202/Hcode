import { nextRunFor, readAutomationMetadata, readBotGlobals, readChannelDrafts, writeAutomationMetadata, writeBotConfig } from './configCodec';
import type { AutomationMetadata, AutomationSchedule, AutomationSnapshot, BotPlatform, BotStatus, ChannelDraft } from './types';

export type AutomationRuntimeRequest = (method: string, params: unknown) => Promise<unknown>;

interface ConfigReadResponse {
  exists: boolean;
  configToml: string;
  connectionCount: number;
  valid: boolean;
  issues: Array<{ platform?: string | null; field: string; message: string }>;
}
interface ThreadStartResponse { thread: { id: string } }
interface SecretEntry { namespace: string; key: string; envVar: string }
interface SecretsReadResponse { secrets: SecretEntry[] }

export class AutomationBotController {
  constructor(private readonly request: AutomationRuntimeRequest) {}

  async load(): Promise<AutomationSnapshot> {
    const [config, secrets] = await Promise.all([
      this.request('hcodeBot/config/read', {}) as Promise<ConfigReadResponse>,
      this.request('hcodeSecrets/read', {}) as Promise<SecretsReadResponse>,
    ]);
    const channels = readChannelDrafts(config.configToml);
    const globals = readBotGlobals(config.configToml);
    const connections = channels.map((channel) => {
      const credentialConfigured = secrets.secrets.some((entry) => entry.namespace === 'bot' && entry.key === channel.platform && Boolean(entry.envVar));
      const configured = Boolean(channel.accountId || channel.endpoint);
      const readiness = !channel.enabled
        ? 'disabled' as const
        : !credentialConfigured
          ? 'missingCredential' as const
          : !channel.endpoint && !globals.controlServiceUrl
            ? 'missingEndpoint' as const
            : config.valid
              ? 'unconnected' as const
              : 'invalidConfig' as const;
      return {
        platform: channel.platform,
        label: channel.platform,
        enabled: channel.enabled,
        configured,
        credentialConfigured,
        endpoint: channel.endpoint || null,
        accountId: channel.accountId || null,
        readiness,
      };
    });
    const status: BotStatus = {
      exists: config.exists,
      enabled: globals.enabled,
      valid: config.valid,
      controlServiceUrl: globals.controlServiceUrl || null,
      defaultWorkspace: globals.workspace || null,
      connectionCount: config.connectionCount,
      readyCount: 0,
      connections,
      issues: config.issues.map((issue) => ({ platform: issue.platform ?? null, field: issue.field, message: issue.message })),
    };
    return {
      configToml: config.configToml,
      channels,
      status,
      metadata: readAutomationMetadata(config.configToml),
    };
  }

  async saveChannels(input: { enabled: boolean; workspace: string; controlServiceUrl: string; channels: ChannelDraft[] }) {
    const config = await this.request('hcodeBot/config/read', {}) as ConfigReadResponse;
    const configToml = writeBotConfig(config.configToml, input.enabled, input.workspace, input.controlServiceUrl, input.channels);
    const result = await this.request('hcodeBot/config/write', { configToml }) as { valid: boolean; issues: Array<{ message: string }> };
    if (!result.valid) throw new Error(result.issues.map((issue) => issue.message).join('；') || 'Bot 配置校验失败');
    return (await this.load()).status;
  }

  async setSecretEnvVar(platform: BotPlatform, envVar: string): Promise<string> {
    const current = await this.request('hcodeSecrets/read', {}) as SecretsReadResponse;
    const next = current.secrets.filter((entry) => !(entry.namespace === 'bot' && entry.key === platform));
    next.push({ namespace: 'bot', key: platform, envVar });
    await this.request('hcodeSecrets/write', { secrets: next });
    return `secret::bot::${platform}`;
  }

  async secretStatus(channels: ChannelDraft[]): Promise<Record<BotPlatform, boolean>> {
    const response = await this.request('hcodeSecrets/read', {}) as SecretsReadResponse;
    return Object.fromEntries(channels.map((channel) => [
      channel.platform,
      response.secrets.some((entry) => entry.namespace === 'bot' && entry.key === channel.platform && Boolean(entry.envVar)),
    ])) as Record<BotPlatform, boolean>;
  }

  async saveMetadata(metadata: AutomationMetadata): Promise<void> {
    const config = await this.request('hcodeBot/config/read', {}) as ConfigReadResponse;
    const result = await this.request('hcodeBot/config/write', {
      configToml: writeAutomationMetadata(config.configToml, metadata),
    }) as { valid: boolean; issues: Array<{ message: string }> };
    if (!result.valid) throw new Error(result.issues.map((issue) => issue.message).join('；'));
  }

  async run(schedule: AutomationSchedule, metadata: AutomationMetadata): Promise<AutomationMetadata> {
    const running = { ...schedule, lastStatus: 'running' as const, lastError: null };
    let schedules = metadata.schedules.map((item) => item.id === schedule.id ? running : item);
    await this.saveMetadata({ ...metadata, schedules });
    try {
      let threadId = schedule.threadId;
      if (!threadId) {
        const started = await this.request('thread/start', {
          cwd: schedule.workspace || null,
          threadSource: 'automation',
          ephemeral: false,
        }) as ThreadStartResponse;
        threadId = started.thread.id;
      }
      await this.request('turn/start', {
        threadId,
        input: [{ type: 'text', text: schedule.prompt, text_elements: [] }],
      });
      const completed: AutomationSchedule = {
        ...running,
        threadId,
        lastRunAt: new Date().toISOString(),
        lastStatus: 'succeeded',
        nextRunAt: nextRunFor(running),
        notificationStatus: running.notificationEnabled ? 'pending' : 'disabled',
      };
      schedules = schedules.map((item) => item.id === schedule.id ? completed : item);
    } catch (cause) {
      const failed: AutomationSchedule = {
        ...running,
        lastRunAt: new Date().toISOString(),
        lastStatus: 'failed',
        lastError: cause instanceof Error ? cause.message : String(cause),
        nextRunAt: nextRunFor(running),
        notificationStatus: running.notificationEnabled ? 'failed' : 'disabled',
      };
      schedules = schedules.map((item) => item.id === schedule.id ? failed : item);
    }
    const next = { ...metadata, schedules };
    await this.saveMetadata(next);
    return next;
  }
}
