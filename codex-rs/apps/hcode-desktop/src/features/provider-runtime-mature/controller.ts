import type { ActionResult, ProviderProfile, ProviderRuntimeRequest, ProviderRuntimeSnapshot, ProviderStatus, RuntimeModel, SecretReference } from './types';

type UnknownRecord = Record<string, unknown>;
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);
const unavailable = (message: string): ActionResult => ({ availability: 'unavailable', message });

function string(value: unknown): string | null { return typeof value === 'string' ? value : null; }
function strings(value: unknown): string[] { return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []; }
function records(value: unknown): UnknownRecord[] { return Array.isArray(value) ? value.filter((item): item is UnknownRecord => typeof item === 'object' && item !== null) : []; }

function modelFrom(value: UnknownRecord): RuntimeModel {
  return { id: string(value.id) ?? 'unknown', displayName: string(value.displayName) ?? string(value.id) ?? 'unknown', reasoningEfforts: strings(value.reasoningEfforts), speed: string(value.speed) };
}

function profileFrom(value: UnknownRecord): ProviderProfile {
  return { id: string(value.id) ?? 'unknown', name: string(value.name) ?? string(value.id) ?? 'unknown', kind: string(value.kind) ?? 'unknown', defaultModel: string(value.defaultModel), models: records(value.models).map((model) => ({ id: string(model.id) ?? 'unknown', name: string(model.name), contextWindow: typeof model.contextWindow === 'number' ? model.contextWindow : null, contextQuota: typeof model.contextQuota === 'number' ? model.contextQuota : null })), capabilities: strings(value.capabilities) };
}

export class ProviderRuntimeController {
  constructor(private readonly request: ProviderRuntimeRequest) {}

  async load(): Promise<ProviderRuntimeSnapshot> {
    const [provider, profiles, secretRefs, models] = await Promise.all([this.loadProvider(), this.loadProfiles(), this.loadSecrets(), this.loadModels()]);
    return { provider, profiles, secretRefs, models, rateLimit: { availability: 'unavailable', message: '当前 app-server 未为 HCode Provider 暴露限额或连通性测试 API。' } };
  }

  async upsertSecretRef(input: SecretReference): Promise<ActionResult> {
    if (!input.namespace.trim() || !input.key.trim() || !input.envVar.trim()) return { availability: 'error', message: 'namespace、key 和环境变量名均不能为空。' };
    try {
      const current = await this.request('hcodeSecrets/read', {}) as { secrets: SecretReference[] };
      const secrets = current.secrets.filter((entry) => entry.namespace !== input.namespace || entry.key !== input.key);
      secrets.push(input);
      await this.request('hcodeSecrets/write', { secrets });
      return { availability: 'ready', message: `已保存引用 secret::${input.namespace}::${input.key}；未读取或保存密钥值。` };
    } catch (error) { return { availability: 'error', message: `保存 Secret 引用失败：${errorMessage(error)}` }; }
  }

  async deleteSecretRef(namespace: string, key: string): Promise<ActionResult> {
    try {
      const current = await this.request('hcodeSecrets/read', {}) as { secrets: SecretReference[] };
      await this.request('hcodeSecrets/write', { secrets: current.secrets.filter((entry) => entry.namespace !== namespace || entry.key !== key) });
      return { availability: 'ready', message: `已删除 Secret 引用 secret::${namespace}::${key}。` };
    } catch (error) { return { availability: 'error', message: `删除 Secret 引用失败：${errorMessage(error)}` }; }
  }

  configureModel(): ActionResult { return unavailable('当前 app-server 没有模型、推理强度或速度偏好的持久化写入 API；选择不会伪装为已保存。'); }
  testConnectivity(): ActionResult { return unavailable('当前 app-server 没有 HCode Provider 连通性测试 API。'); }
  importConfig(): ActionResult { return unavailable('Provider 导入 API 尚未提供；为避免把敏感配置写入未知位置，导入已禁用。'); }
  exportConfig(): ActionResult { return unavailable('Provider 导出 API 尚未提供；该模块不会导出可能含凭据引用的原始配置。'); }

  private async loadProvider(): Promise<ProviderStatus> {
    try {
      const response = await this.request('hcodeProvider/config/read', {}) as UnknownRecord;
      return { exists: response.exists === true, valid: response.valid === true, providerCount: typeof response.providerCount === 'number' ? response.providerCount : null, issues: records(response.issues).map((issue) => ({ providerId: string(issue.providerId), field: string(issue.field) ?? 'unknown', message: string(issue.message) ?? '未知配置问题' })), availability: 'ready', error: null };
    } catch (error) { return { exists: null, valid: null, providerCount: null, issues: [], availability: 'error', error: errorMessage(error) }; }
  }

  private async loadProfiles(): Promise<ProviderProfile[]> { try { const response = await this.request('hcodeProvider/defaults/list', { cursor: null, limit: 100 }) as UnknownRecord; return records(response.data).map(profileFrom); } catch { return []; } }
  private async loadSecrets(): Promise<SecretReference[]> { try { const response = await this.request('hcodeSecrets/read', {}) as { secrets: SecretReference[] }; return response.secrets; } catch { return []; } }
  private async loadModels(): Promise<RuntimeModel[]> { try { const response = await this.request('model/list', { cursor: null, limit: 100, includeHidden: false }) as UnknownRecord; return records(response.data).map(modelFrom); } catch { return []; } }
}
