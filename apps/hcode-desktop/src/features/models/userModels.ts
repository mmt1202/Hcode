export type UserModelDefinition = {
  description: string;
  displayName: string;
  id: string;
  model: string;
  reasoningEfforts: string[];
};

const STORAGE_KEY = "hcode:user-models";
const CHANGE_EVENT = "hcode:user-models-changed";
const DEFAULT_REASONING_EFFORTS = ["low", "medium", "high"];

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
  const refresh = () => listener(readUserModels());
  const customHandler = (event: Event) => {
    const detail = (event as CustomEvent<UserModelDefinition[]>).detail;
    listener(detail ? normalizeUserModels(detail) : readUserModels());
  };
  const storageHandler = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) refresh();
  };
  const visibilityHandler = () => {
    if (document.visibilityState === "visible") refresh();
  };
  window.addEventListener(CHANGE_EVENT, customHandler);
  window.addEventListener("storage", storageHandler);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", visibilityHandler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, customHandler);
    window.removeEventListener("storage", storageHandler);
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", visibilityHandler);
  };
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

export function parseReasoningEfforts(value: string): string[] {
  return normalizeReasoningEfforts(value.split(/[，,\s]+/g));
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
    reasoningEfforts: normalizeReasoningEfforts(candidate.reasoningEfforts),
  };
}

function normalizeReasoningEfforts(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_REASONING_EFFORTS];
  const normalized = [...new Set(value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => clean(entry, 40))
    .filter(Boolean))]
    .slice(0, 12);
  return normalized.length ? normalized : [...DEFAULT_REASONING_EFFORTS];
}

function clean(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}
