export interface ProviderDraft {
  providerId: string;
  displayName: string;
  modelProvider: `hcode:${string}`;
  baseUrl: string;
  defaultModel: string;
  reasoningProtocol: "deepseek" | "local" | "openai-compatible" | "qwen";
  secretRef: string;
  envKey: string;
  balanceUrl: string;
  apiKey?: string;
}

export function createDefaultProviderDraft(providerId: string): ProviderDraft {
  const envKey = `${providerId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY`;
  return {
    balanceUrl: "",
    baseUrl: "",
    defaultModel: "",
    displayName: providerId,
    envKey,
    modelProvider: `hcode:${providerId}`,
    providerId,
    reasoningProtocol: "openai-compatible",
    secretRef: `env:${envKey}`,
  };
}

export function validateProviderDraft(draft: ProviderDraft) {
  const errors: string[] = [];
  if (draft.apiKey) {
    errors.push(
      "Provider secrets must use secretRef or envKey, not inline apiKey.",
    );
  }
  if (!draft.modelProvider.startsWith("hcode:")) {
    errors.push(
      "HCode desktop providers must use modelProvider values in the hcode:<providerId> namespace.",
    );
  }
  return errors;
}
