import { defaultBotPolicy, parseBotPolicy, serializeBotPolicy, validateReference } from './safeConfig';
import type { BotActionResult, BotEvent, BotPolicy, BotReadiness, BotRequest, BotRuntimeController, BotRuntimeSnapshot } from './types';

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue => typeof value === 'object' && value !== null ? value as RecordValue : {};
const records = (value: unknown): RecordValue[] => Array.isArray(value) ? value.map(record) : [];
const text = (value: unknown): string => typeof value === 'string' ? value : '';
const number = (value: unknown): number => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const platformId = (value: unknown): string => text(value) === 'wechat' ? 'weChat' : text(value);
const message = (error: unknown): string => error instanceof Error ? error.message : String(error);
const reasons: Record<BotReadiness, string> = {
  missingConfig: 'notConfigured：尚未保存 Bot 配置。', disabled: '连接已禁用。', missingCredential: '缺少安全凭据引用。',
  missingEndpoint: '缺少 webhook/control endpoint。', invalidConfig: '配置未通过服务端校验。',
  providerUnavailable: 'providerUnavailable：配置存在，但平台 Provider Runtime 未建立连接。',
  ready: 'Provider Runtime 已验证可用。', notConfigured: 'notConfigured：未配置。',
};
const empty = (): BotRuntimeSnapshot => ({ phase: 'idle', policy: defaultBotPolicy(), configExists: false, configValid: true, connections: [], events: [], automation: { clientConnected: false, jobCount: 0, pendingRecoveryCount: 0, notificationPendingCount: 0 }, issues: [], error: null });

export class BotRuntimeControllerImpl implements BotRuntimeController {
  private snapshot = empty();
  private readonly listeners = new Set<() => void>();
  constructor(private readonly request: BotRequest) {}
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  getSnapshot = () => this.snapshot;

  async load(): Promise<void> {
    this.set({ ...this.snapshot, phase: 'loading', error: null });
    try {
      const [configValue, statusValue, stateValue, eventValue] = await Promise.all([
        this.request('hcodeBot/config/read', {}), this.request('hcodeBot/status/read', {}),
        this.request('hcodeAutomation/state/read', { now: Math.floor(Date.now() / 1000), clientConnected: true }),
        this.request('hcodeAutomation/event/export', { fromAt: null, toAt: null }),
      ]);
      const config = record(configValue); const status = record(statusValue); const state = record(stateValue);
      const connections = records(status.connections).map((item) => {
        const readiness = (text(item.readiness) || 'notConfigured') as BotReadiness;
        return { platform: platformId(item.platform), label: text(item.label) || platformId(item.platform), enabled: item.enabled === true, configured: item.configured === true, credentialConfigured: item.credentialConfigured === true, endpoint: typeof item.endpoint === 'string' ? item.endpoint : null, accountId: typeof item.accountId === 'string' ? item.accountId : null, readiness, failureReason: reasons[readiness] ?? readiness, connected: false as const, sent: false as const };
      });
      const events: BotEvent[] = records(record(eventValue).events).map((item) => ({ eventId: text(item.eventId), jobId: text(item.jobId), kind: text(item.kind), occurredAt: number(item.occurredAt), threadId: typeof item.threadId === 'string' ? item.threadId : null, detail: text(item.detail), failed: /fail|error|reject/i.test(text(item.kind) + text(item.detail)) }));
      const issues = [...records(config.issues), ...records(status.issues)].map((item) => text(item.message)).filter(Boolean);
      this.set({ phase: 'ready', policy: parseBotPolicy(text(config.configToml)), configExists: config.exists === true, configValid: config.valid === true && status.valid === true, connections, events, automation: { clientConnected: state.clientConnected === true, jobCount: number(state.jobCount), pendingRecoveryCount: number(state.pendingRecoveryCount), notificationPendingCount: number(state.notificationPendingCount) }, issues, error: issues.length ? `配置问题：${issues.join('；')}` : null });
    } catch (error) { this.set({ ...this.snapshot, phase: 'error', error: message(error) }); }
  }

  async save(policy: BotPolicy): Promise<BotActionResult> {
    const issue = policy.connections.map(validateReference).find(Boolean);
    if (issue) return { availability: 'unavailable', message: issue };
    try {
      const result = record(await this.request('hcodeBot/config/write', { configToml: serializeBotPolicy(policy) }));
      if (result.valid !== true) return { availability: 'unavailable', message: records(result.issues).map((item) => text(item.message)).join('；') || '配置未通过校验。' };
      await this.load(); return { availability: 'ready', message: '安全引用与 Bot 策略已保存。' };
    } catch (error) { return { availability: 'error', message: message(error) }; }
  }
  private set(snapshot: BotRuntimeSnapshot) { this.snapshot = snapshot; this.listeners.forEach((listener) => listener()); }
}
export const createBotRuntimeController = (request: BotRequest): BotRuntimeController => new BotRuntimeControllerImpl(request);
export const readinessLabel = (value: BotReadiness): string => reasons[value] ?? value;
