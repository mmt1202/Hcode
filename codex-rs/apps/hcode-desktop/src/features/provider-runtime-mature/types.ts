export type ProviderRuntimeRequest = (method: string, params: Record<string, unknown>) => Promise<unknown>;
export type Availability = 'ready' | 'unavailable' | 'error';

export interface ProviderStatus { exists: boolean | null; valid: boolean | null; providerCount: number | null; issues: Array<{ providerId: string | null; field: string; message: string }>; availability: Availability; error: string | null; }
export interface ProviderProfile { id: string; name: string; kind: string; defaultModel: string | null; models: Array<{ id: string; name: string | null; contextWindow: number | null; contextQuota: number | null }>; capabilities: string[]; }
export interface SecretReference { namespace: string; key: string; envVar: string; }
export interface RuntimeModel { id: string; displayName: string; reasoningEfforts: string[]; speed: string | null; }
export interface ProviderRuntimeSnapshot { provider: ProviderStatus; profiles: ProviderProfile[]; secretRefs: SecretReference[]; models: RuntimeModel[]; rateLimit: { availability: Availability; message: string }; }
export interface ActionResult { availability: Availability; message: string; }
