export type ProviderModelOverride = {
  model: string;
  reasoningProtocol?: string;
  supportedEfforts?: string[];
  defaultEffort?: string;
  vision?: boolean | null;
  contextWindow?: number | null;
};

export function mergedFetchedProviderModels(current: string[], fetched: string[], options: { preserveCurated?: boolean } = {}): string[] {
  const saved = uniqueStrings(current);
  if (options.preserveCurated && saved.length > 0) return saved;
  return uniqueStrings([...saved, ...fetched]);
}

export function providerModelCandidates(current: string[], fetched: string[]): string[] {
  return uniqueStrings([...current, ...fetched]).filter(isLikelyChatModel);
}

export function inferredVisionModels(models: string[]): string[] {
  return uniqueStrings(models).filter((model) => isLikelyChatModel(model) && isLikelyVisionModel(model));
}

export function providerDefaultModel(currentDefault: string, models: string[]): string {
  const current = currentDefault.trim();
  return current && models.includes(current) ? current : models[0] ?? "";
}

export function providerModelContextWindowDrafts(overrides: ProviderModelOverride[] | null | undefined): Record<string, string> {
  const drafts: Record<string, string> = {};
  for (const override of overrides ?? []) {
    const model = override.model.trim();
    const contextWindow = normalizedContextWindow(override.contextWindow);
    if (model && contextWindow > 0) drafts[model] = String(contextWindow);
  }
  return drafts;
}

export function providerModelContextWindowIsSmall(value: unknown): boolean {
  const contextWindow = normalizedContextWindow(value);
  return contextWindow > 0 && contextWindow < 16_384;
}

export function mergeProviderModelContextWindows(
  overrides: ProviderModelOverride[] | null | undefined,
  models: string[],
  drafts: Record<string, string>,
): ProviderModelOverride[] {
  const existing = new Map((overrides ?? []).map((override) => [override.model.trim(), override]));
  const merged: ProviderModelOverride[] = [];
  for (const model of uniqueStrings(models)) {
    const previous = existing.get(model);
    const contextWindow = normalizedContextWindow(drafts[model]);
    const override: ProviderModelOverride = {
      model,
      reasoningProtocol: previous?.reasoningProtocol ?? "",
      supportedEfforts: previous?.supportedEfforts ?? [],
      defaultEffort: previous?.defaultEffort ?? "",
      vision: previous?.vision ?? null,
      contextWindow,
    };
    if (
      override.reasoningProtocol?.trim()
      || override.supportedEfforts?.length
      || override.defaultEffort?.trim()
      || override.vision != null
      || contextWindow > 0
    ) merged.push(override);
  }
  return merged;
}

export function providerRequiresKey(provider: { requiresKey?: boolean; envKey?: string; apiKeyEnv?: string }): boolean {
  if (typeof provider.requiresKey === "boolean") return provider.requiresKey;
  return Boolean((provider.envKey ?? provider.apiKeyEnv ?? "").trim());
}

export function providerIsConfigured(provider: { configured?: boolean; requiresKey?: boolean; envKey?: string; apiKeyEnv?: string; keySet?: boolean }): boolean {
  if (typeof provider.configured === "boolean") return provider.configured;
  return !providerRequiresKey(provider) || Boolean(provider.keySet);
}

export function providerApiKeyEnvForSave(name: string, configuredEnvKey: string, keyDraft: string): string {
  const explicit = configuredEnvKey.trim();
  if (explicit) return explicit;
  return keyDraft.trim() ? apiKeyEnvFromProviderName(name) : "";
}

export function apiKeyEnvFromProviderName(name: string): string {
  const source = name.trim();
  const stem = source
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (stem) {
    const validStem = /^[0-9]/.test(stem) ? `CUSTOM_${stem}` : stem;
    return `${validStem}_API_KEY`;
  }
  return `CUSTOM_${fnv1a32(source)}_API_KEY`;
}

export function isLikelyChatModel(model: string): boolean {
  const lower = model.trim().toLowerCase();
  if (!lower) return false;
  for (const term of ["text-embedding", "text-to-speech", "speech-to-text"]) {
    if (lower.includes(term)) return false;
  }
  const nonChatTokens = new Set(["asr", "stt", "tts", "whisper", "embedding", "moderation", "rerank", "dall", "transcription"]);
  return !lower.split(/[-_./:]+/).some((token) => nonChatTokens.has(token));
}

export function isLikelyVisionModel(model: string): boolean {
  const lower = model.trim().toLowerCase();
  if (!lower) return false;
  const tokens = lower.split(/[-_./:]+/);
  if (tokens.includes("audio")) return false;
  if (lower.startsWith("gpt-4o")) return true;
  return tokens.some((token) => new Set(["vl", "vision", "visual", "multimodal", "omni"]).has(token));
}

function normalizedContextWindow(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.min(Math.trunc(parsed), Number.MAX_SAFE_INTEGER);
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const value of values) {
    const normalized = value.trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    output.push(normalized);
  }
  return output;
}

function fnv1a32(value: string): string {
  let hash = 0x811c9dc5 >>> 0;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
