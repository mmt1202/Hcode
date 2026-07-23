import type { UserModelDefinition } from "../models/userModels";

export type ComposerCatalogModel = {
  defaultReasoningEffort: string;
  description: string;
  displayName: string;
  id: string;
  isDefault: boolean;
  model: string;
  providerId: string | null;
  source: "configured" | "provider" | "runtime" | "user";
  supportedReasoningEfforts: string[];
};

type RuntimeModelLike = {
  defaultReasoningEffort?: string | null;
  description?: string | null;
  displayName?: string | null;
  hidden?: boolean;
  id: string;
  isDefault?: boolean;
  model: string;
  supportedReasoningEfforts?: Array<{ reasoningEffort: string }>;
};

type ProviderLike = {
  defaultModel?: string | null;
  id: string;
  name: string;
};

export function buildComposerModelCatalog({
  activeProviderId,
  configuredModel,
  providers,
  runtimeModels,
  userModels,
}: {
  activeProviderId: string | null;
  configuredModel: string;
  providers: readonly ProviderLike[];
  runtimeModels: readonly RuntimeModelLike[];
  userModels: readonly UserModelDefinition[];
}): ComposerCatalogModel[] {
  const catalog = new Map<string, ComposerCatalogModel>();

  const put = (model: ComposerCatalogModel, replace = true) => {
    const key = model.model.trim().toLocaleLowerCase();
    if (!key || (!replace && catalog.has(key))) return;
    catalog.set(key, model);
  };

  for (const provider of providers) {
    const model = provider.defaultModel?.trim();
    if (!model) continue;
    put({
      id: `provider:${provider.id}:${model}`,
      model,
      displayName: model,
      description: `${provider.name || provider.id} 的默认模型`,
      isDefault: false,
      defaultReasoningEffort: "medium",
      supportedReasoningEfforts: ["low", "medium", "high"],
      providerId: provider.id,
      source: "provider",
    }, false);
  }

  const configured = configuredModel.trim();
  if (configured) {
    put({
      id: `configured:${configured}`,
      model: configured,
      displayName: configured,
      description: "当前 Provider 配置中的执行模型",
      isDefault: true,
      defaultReasoningEffort: "medium",
      supportedReasoningEfforts: ["low", "medium", "high"],
      providerId: activeProviderId,
      source: "configured",
    }, false);
  }

  for (const model of userModels) {
    const key = model.model.trim().toLocaleLowerCase();
    const existing = catalog.get(key);
    const inferredProviderId = providers.find((provider) => {
      const id = provider.id.trim().toLocaleLowerCase();
      const name = provider.name.trim().toLocaleLowerCase();
      return (id && key.includes(id)) || (name && key.includes(name));
    })?.id ?? null;
    put({
      id: model.id,
      model: model.model,
      displayName: model.displayName || model.model,
      description: model.description || "用户添加的兼容模型",
      isDefault: false,
      defaultReasoningEffort: model.reasoningEfforts.includes("medium") ? "medium" : model.reasoningEfforts[0] ?? "medium",
      supportedReasoningEfforts: model.reasoningEfforts.length ? [...model.reasoningEfforts] : ["low", "medium", "high"],
      providerId: existing?.providerId ?? inferredProviderId ?? activeProviderId,
      source: "user",
    });
  }

  for (const model of runtimeModels) {
    if (model.hidden || !model.model.trim()) continue;
    const efforts = (model.supportedReasoningEfforts ?? [])
      .map((item) => item.reasoningEffort)
      .filter(Boolean);
    put({
      id: model.id,
      model: model.model,
      displayName: model.displayName || model.model,
      description: model.description || model.model,
      isDefault: Boolean(model.isDefault),
      defaultReasoningEffort: String(model.defaultReasoningEffort || efforts[0] || "medium"),
      supportedReasoningEfforts: efforts.length ? efforts : ["low", "medium", "high"],
      providerId: activeProviderId,
      source: "runtime",
    });
  }

  const configuredKey = configured.toLocaleLowerCase();
  return [...catalog.values()].sort((left, right) => {
    const leftConfigured = left.model.toLocaleLowerCase() === configuredKey ? 0 : 1;
    const rightConfigured = right.model.toLocaleLowerCase() === configuredKey ? 0 : 1;
    if (leftConfigured !== rightConfigured) return leftConfigured - rightConfigured;
    const sourceRank = { runtime: 0, user: 1, provider: 2, configured: 3 } as const;
    const rankDifference = sourceRank[left.source] - sourceRank[right.source];
    if (rankDifference) return rankDifference;
    return left.displayName.localeCompare(right.displayName);
  });
}
