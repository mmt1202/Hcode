export type UserModelDefinition = {
  description: string;
  displayName: string;
  id: string;
  model: string;
};

const STORAGE_KEY = "hcode:user-models";
const CHANGE_EVENT = "hcode:user-models-changed";

export function readUserModels(): UserModelDefinition[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    return normalizeUserModels(value);
  } catch {
    return [];
  }
}

export function writeUserModels(models: readonly UserModelDefinition[]): UserModelDefinition[] {
  const normalized = normalizeUserModels(models);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function onUserModelsChanged(listener: (models: UserModelDefinition[]) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = (event: Event) => listener(normalizeUserModels((event as CustomEvent<UserModelDefinition[]>).detail));
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

export function upsertUserModel(models: readonly UserModelDefinition[], model: UserModelDefinition): UserModelDefinition[] {
  const normalized = normalizeUserModel(model);
  if (!normalized) return normalizeUserModels(models);
  return normalizeUserModels([
    ...models.filter((entry) => entry.id !== normalized.id && entry.model !== normalized.model),
    normalized,
  ]);
}

export function removeUserModel(models: readonly UserModelDefinition[], id: string): UserModelDefinition[] {
  return normalizeUserModels(models.filter((model) => model.id !== id));
}

export function normalizeUserModels(value: unknown): UserModelDefinition[] {
  if (!Array.isArray(value)) return [];
  const output: UserModelDefinition[] = [];
  const ids = new Set<string>();
  const modelIds = new Set<string>();
  for (const candidate of value) {
    const model = normalizeUserModel(candidate);
    if (!model || ids.has(model.id) || modelIds.has(model.model)) continue;
    ids.add(model.id);
    modelIds.add(model.model);
    output.push(model);
  }
  return output.slice(0, 100);
}

function normalizeUserModel(value: unknown): UserModelDefinition | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Partial<UserModelDefinition>;
  const model = clean(candidate.model, 160);
  if (!model) return null;
  const id = clean(candidate.id, 160) || `user:${model}`;
  return {
    id,
    model,
    displayName: clean(candidate.displayName, 120) || model,
    description: clean(candidate.description, 280) || "用户添加的兼容模型",
  };
}

function clean(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}
