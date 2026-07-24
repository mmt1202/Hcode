import {
  CheckCircle2,
  Cpu,
  KeyRound,
  RefreshCw,
  Route,
  Server,
  Settings2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { HcodeProviderProfile } from "../../../generated/app-server/v2/HcodeProviderProfile";
import { HCodeSelect, type HCodeSelectOption } from "../../../ui/select";
import {
  isConfigKeyManaged,
} from "../settingsOrigin";
import { useRegisterSettingsPageState, useSettingsWorkbench } from "../SettingsWorkbench";
import { useSettingsMutation } from "../useSettingsMutation";
import { ModelProviderSettings } from "./ModelProviderSettings";
import { ProviderModelIntelligence } from "./ProviderModelIntelligence";
import { ProviderRuntimeRestartCard } from "./ProviderRuntimeRestartCard";

export type ModelSettingsTab = "providers" | "models" | "routing" | "secrets" | "advanced";

type RouteDraft = {
  providerId: string;
  model: string;
  reviewModel: string;
};

const tabs: Array<{ id: ModelSettingsTab; label: string; description: string; icon: typeof Server }> = [
  { id: "providers", label: "服务商", description: "连接状态与默认服务商", icon: Server },
  { id: "models", label: "模型", description: "可用模型与能力", icon: Cpu },
  { id: "routing", label: "路由", description: "默认与规划模型", icon: Route },
  { id: "secrets", label: "密钥", description: "本机加密凭据", icon: KeyRound },
  { id: "advanced", label: "高级配置", description: "TOML 与 Runtime 诊断", icon: Settings2 },
];

export function modelSettingsTabForField(
  fieldId: string | null | undefined,
  advancedMode: boolean,
): ModelSettingsTab | null {
  switch (fieldId) {
    case "models.providers":
      return "providers";
    case "models.modelList":
      return "models";
    case "models.defaultModel":
    case "models.planningModel":
    case "models.subagentModel":
    case "models.reasoning":
    case "models.routing":
      return "routing";
    case "models.apiKey":
      return "secrets";
    case "models.providerConfig":
      return advancedMode ? "advanced" : "providers";
    default:
      return null;
  }
}

function normalizeProviderId(value: unknown): string {
  const provider = String(value ?? "").trim();
  return provider.startsWith("hcode:") ? provider.slice("hcode:".length) : provider;
}

function joinPath(root: string, ...parts: string[]) {
  const separator = root.includes("\\") ? "\\" : "/";
  return [root.replace(/[\\/]$/, ""), ...parts].join(separator);
}

function providerStatusLabel(provider: HcodeProviderProfile, configured: boolean) {
  if (provider.kind === "local") return "本地可用";
  return configured ? "密钥已配置" : "等待配置密钥";
}

function addFallbackOption(
  options: HCodeSelectOption<string>[],
  value: string,
  label: string,
): HCodeSelectOption<string>[] {
  if (!value || options.some((option) => option.value === value)) return options;
  return [
    { value, label, description: value, badge: "当前配置", group: "配置中的值", keywords: [value] },
    ...options,
  ];
}

export function ModelSettingsWorkbench({
  runtime,
  selectedFieldId,
}: {
  runtime: AppServerRuntimeController;
  selectedFieldId?: string | null;
}) {
  const { activeScope, advancedMode } = useSettingsWorkbench();
  const providers = runtime.providerDefaults?.data ?? [];
  const models = runtime.modelList?.data ?? [];
  const origins = runtime.config?.origins;
  const providerLocked = isConfigKeyManaged("model_provider", origins);
  const modelLocked = isConfigKeyManaged("model", origins);
  const reviewModelLocked = isConfigKeyManaged("review_model", origins);
  const configuredProviderId = normalizeProviderId(runtime.config?.config.model_provider);
  const initialProvider = providers.find((provider) => provider.id === configuredProviderId) ?? providers[0] ?? null;
  const initialRoute = useMemo<RouteDraft>(() => ({
    providerId: initialProvider?.id ?? configuredProviderId,
    model: String(runtime.config?.config.model ?? initialProvider?.defaultModel ?? models[0]?.model ?? ""),
    reviewModel: String(runtime.config?.config.review_model ?? runtime.config?.config.model ?? initialProvider?.defaultModel ?? models[0]?.model ?? ""),
  }), [configuredProviderId, initialProvider?.defaultModel, initialProvider?.id, models, runtime.config?.config.model, runtime.config?.config.review_model]);
  const routeSignature = JSON.stringify(initialRoute);
  const [activeTab, setActiveTab] = useState<ModelSettingsTab>(() => modelSettingsTabForField(selectedFieldId, advancedMode) ?? "providers");
  const [routeDraft, setRouteDraft] = useState<RouteDraft>(initialRoute);
  const [savedRoute, setSavedRoute] = useState<RouteDraft>(initialRoute);
  const [modelQuery, setModelQuery] = useState("");
  const [secretProviderId, setSecretProviderId] = useState(initialProvider?.id ?? "deepseek");
  const [secretValue, setSecretValue] = useState("");
  const [secretStatuses, setSecretStatuses] = useState<Array<{ configured: boolean; key: string; namespace: string; secretRef: string; source: string }>>([]);
  const [secretFeedback, setSecretFeedback] = useState<string | null>(null);
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const workspaceConfigPath = workspaceRoot ? joinPath(workspaceRoot, ".hcode", "config.toml") : "";
  const dirty = JSON.stringify(routeDraft) !== JSON.stringify(savedRoute);
  const validationErrors = [
    ...(!routeDraft.providerId.trim() ? ["请选择服务商"] : []),
    ...(!routeDraft.model.trim() ? ["请选择默认执行模型"] : []),
    ...(activeScope === "workspace" && !workspaceRoot ? ["当前没有可写入项目设置的工作区"] : []),
    ...(providerLocked && routeDraft.providerId !== savedRoute.providerId ? ["模型服务商由企业策略锁定"] : []),
    ...(modelLocked && routeDraft.model !== savedRoute.model ? ["默认执行模型由企业策略锁定"] : []),
    ...(reviewModelLocked && routeDraft.reviewModel !== savedRoute.reviewModel ? ["规划与审查模型由企业策略锁定"] : []),
  ];

  useEffect(() => {
    setRouteDraft(initialRoute);
    setSavedRoute(initialRoute);
    setSecretProviderId((current) => providers.some((provider) => provider.id === current) ? current : initialProvider?.id ?? "deepseek");
  }, [routeSignature]);

  useEffect(() => {
    const requestedTab = modelSettingsTabForField(selectedFieldId, advancedMode);
    if (requestedTab) setActiveTab(requestedTab);
  }, [advancedMode, selectedFieldId]);

  useEffect(() => {
    if (!advancedMode && activeTab === "advanced") setActiveTab("providers");
  }, [activeTab, advancedMode]);

  const providerSignature = providers.map((provider) => provider.id).join("|");
  useEffect(() => {
    const lookups = providers.map((provider) => ({ key: provider.id, namespace: "hcode" }));
    if (!lookups.length) {
      setSecretStatuses([]);
      return;
    }
    let cancelled = false;
    runtime.readSecretValueStatus({ secrets: lookups })
      .then((response) => {
        if (!cancelled) setSecretStatuses(response.statuses);
      })
      .catch(() => {
        if (!cancelled) setSecretStatuses([]);
      });
    return () => { cancelled = true; };
  }, [providerSignature, runtime.readSecretValueStatus]);

  const providerOptions = useMemo<HCodeSelectOption<string>[]>(() => addFallbackOption(
    providers.map((provider) => ({
      value: provider.id,
      label: provider.name,
      description: provider.defaultModel ?? provider.baseUrl ?? provider.kind,
      badge: provider.kind,
      keywords: [provider.id, provider.baseUrl ?? "", provider.defaultModel ?? ""],
    })),
    routeDraft.providerId,
    routeDraft.providerId || "当前服务商",
  ), [providers, routeDraft.providerId]);

  const modelOptions = useMemo<HCodeSelectOption<string>[]>(() => {
    let options = models.filter((model) => !model.hidden).map((model) => ({
      value: model.model,
      label: model.displayName || model.model,
      description: model.description || model.model,
      badge: model.isDefault ? "默认" : model.supportedReasoningEfforts.length ? `${model.supportedReasoningEfforts.length} 档推理` : undefined,
      keywords: [model.id, model.model, ...model.inputModalities],
    } satisfies HCodeSelectOption<string>));
    options = addFallbackOption(options, routeDraft.model, routeDraft.model || "当前模型");
    options = addFallbackOption(options, routeDraft.reviewModel, routeDraft.reviewModel || "当前规划模型");
    return options;
  }, [models, routeDraft.model, routeDraft.reviewModel]);

  const visibleModels = useMemo(() => {
    const query = modelQuery.trim().toLowerCase();
    if (!query) return models.filter((model) => !model.hidden);
    return models.filter((model) => !model.hidden && [
      model.id,
      model.model,
      model.displayName,
      model.description,
      ...model.inputModalities,
    ].join(" ").toLowerCase().includes(query));
  }, [modelQuery, models]);

  async function saveRoute(): Promise<boolean> {
    if (validationErrors.length) return false;
    const filePath = activeScope === "workspace" ? workspaceConfigPath : null;
    const result = await mutation.mutate(async () => {
      const writes: Array<Promise<unknown>> = [];
      if (!providerLocked) writes.push(runtime.writeConfigValue({ expectedVersion: null, filePath, keyPath: "model_provider", mergeStrategy: "replace", value: `hcode:${routeDraft.providerId}` }));
      if (!modelLocked) writes.push(runtime.writeConfigValue({ expectedVersion: null, filePath, keyPath: "model", mergeStrategy: "replace", value: routeDraft.model }));
      if (!reviewModelLocked) writes.push(runtime.writeConfigValue({ expectedVersion: null, filePath, keyPath: "review_model", mergeStrategy: "replace", value: routeDraft.reviewModel || routeDraft.model }));
      await Promise.all(writes);
      return routeDraft;
    }, { success: activeScope === "workspace" ? "当前项目模型路由已保存" : "默认模型路由已保存" });
    if (!result) return false;
    setSavedRoute(result);
    setRouteDraft(result);
    return true;
  }

  function resetRoute() {
    setRouteDraft(savedRoute);
    mutation.clearFeedback();
  }

  useRegisterSettingsPageState({
    pageId: "models",
    dirty,
    saving: mutation.busy,
    validationErrors,
    restart: "runtime",
    save: saveRoute,
    reset: resetRoute,
  });

  function setProviderAsDefault(provider: HcodeProviderProfile) {
    if (providerLocked && modelLocked) return;
    const nextModel = provider.defaultModel ?? routeDraft.model;
    setRouteDraft((current) => ({
      ...current,
      providerId: providerLocked ? current.providerId : provider.id,
      model: modelLocked ? current.model : nextModel || current.model,
    }));
    setActiveTab("routing");
  }

  async function saveSecret() {
    const value = secretValue.trim();
    if (!secretProviderId || !value) {
      setSecretFeedback("请选择服务商并填写 API Key");
      return;
    }
    setSecretFeedback("正在写入本机加密存储…");
    try {
      const response = await runtime.saveSecretValue({ key: secretProviderId, namespace: "hcode", value });
      const status = await runtime.readSecretValueStatus({ secrets: [{ key: secretProviderId, namespace: "hcode" }] });
      setSecretStatuses((current) => [
        ...current.filter((entry) => entry.namespace !== "hcode" || entry.key !== secretProviderId),
        ...status.statuses,
      ]);
      setSecretValue("");
      setSecretFeedback(response.stored ? `已保存 ${response.secretRef}` : "密钥保存未完成");
    } catch (error) {
      setSecretFeedback(error instanceof Error ? error.message : "保存 API Key 失败");
    }
  }

  async function deleteSecret(providerId: string) {
    try {
      const response = await runtime.deleteSecretValue({ key: providerId, namespace: "hcode" });
      setSecretStatuses((current) => current.map((entry) => entry.key === providerId && entry.namespace === "hcode" ? { ...entry, configured: false } : entry));
      setSecretFeedback(response.deleted ? `已删除 ${response.secretRef}` : `${response.secretRef} 不存在`);
    } catch (error) {
      setSecretFeedback(error instanceof Error ? error.message : "删除 API Key 失败");
    }
  }

  return <div className="settings-model-workbench">
    <nav className="settings-model-tabs" aria-label="模型设置分类">
      {tabs.filter((tab) => tab.id !== "advanced" || advancedMode).map(({ description, icon: Icon, id, label }) => <button key={id} type="button" aria-pressed={activeTab === id} onClick={() => setActiveTab(id)}>
        <Icon size={15} />
        <span><strong>{label}</strong><small>{description}</small></span>
      </button>)}
    </nav>

    {activeTab === "providers" ? <section className="settings-model-panel" data-setting-id="models.providers" tabIndex={-1}>
      <header className="settings-card-header">
        <div><h2>模型服务商</h2><p>查看 Provider 连接信息、默认模型、能力和本机凭据状态。</p></div>
        <button type="button" onClick={() => void runtime.refreshCapabilityState()}><RefreshCw size={13} />刷新状态</button>
      </header>
      {providers.length ? <div className="settings-provider-card-grid">{providers.map((provider) => {
        const configured = provider.kind === "local" || secretStatuses.some((status) => status.namespace === "hcode" && status.key === provider.id && status.configured);
        const selected = routeDraft.providerId === provider.id;
        const routeLocked = providerLocked && modelLocked;
        return <article className="settings-provider-card" data-selected={selected ? "true" : "false"} key={provider.id}>
          <header>
            <span className="settings-provider-icon"><Server size={17} /></span>
            <div><h3>{provider.name}</h3><p>{provider.id} · {provider.kind}</p></div>
            <span className={`settings-provider-status${configured ? " is-ready" : ""}`}>{providerStatusLabel(provider, configured)}</span>
          </header>
          <dl>
            <div><dt>默认模型</dt><dd>{provider.defaultModel || "未声明"}</dd></div>
            <div><dt>Base URL</dt><dd>{provider.baseUrl || "本地 Provider"}</dd></div>
            <div><dt>能力</dt><dd>{provider.capabilities.length ? provider.capabilities.join("、") : "未声明"}</dd></div>
          </dl>
          <footer>
            <button disabled={routeLocked} type="button" onClick={() => setProviderAsDefault(provider)}>{selected ? <CheckCircle2 size={13} /> : <Route size={13} />}{routeLocked ? "企业策略锁定" : selected ? "当前路由" : "设为默认"}</button>
            {!configured && provider.kind !== "local" ? <button type="button" onClick={() => { setSecretProviderId(provider.id); setActiveTab("secrets"); }}><KeyRound size={13} />配置密钥</button> : null}
          </footer>
        </article>;
      })}</div> : <div className="settings-model-empty"><Server size={22} /><strong>没有可用服务商</strong><span>请在高级配置中添加 Provider，或刷新 Runtime 状态。</span></div>}
    </section> : null}

    {activeTab === "models" ? <section className="settings-model-panel" data-setting-id="models.modelList" tabIndex={-1}>
      <header className="settings-card-header">
        <div><h2>可用模型</h2><p>模型目录直接来自当前 Runtime，隐藏模型不会出现在此列表。</p></div>
        <label className="settings-model-search"><input value={modelQuery} onChange={(event) => setModelQuery(event.target.value)} placeholder="搜索模型、能力或模态" /></label>
      </header>
      {visibleModels.length ? <div className="settings-model-list">{visibleModels.map((model) => <article key={model.id} data-selected={routeDraft.model === model.model ? "true" : "false"}>
        <div className="settings-model-list-main"><strong>{model.displayName || model.model}</strong><code>{model.model}</code><p>{model.description || "Runtime 未提供模型说明"}</p></div>
        <div className="settings-model-badges">
          {model.isDefault ? <span>目录默认</span> : null}
          {model.inputModalities.map((modality) => <span key={modality}>{modality}</span>)}
          {model.supportedReasoningEfforts.length ? <span>{model.supportedReasoningEfforts.length} 档推理</span> : null}
          {model.supportsPersonality ? <span>Personality</span> : null}
        </div>
        <button disabled={modelLocked} type="button" onClick={() => { setRouteDraft((current) => ({ ...current, model: model.model })); setActiveTab("routing"); }}>{modelLocked ? "企业策略锁定" : routeDraft.model === model.model ? "当前默认" : "设为默认"}</button>
      </article>)}</div> : <div className="settings-model-empty"><Cpu size={22} /><strong>没有匹配模型</strong><span>刷新 Runtime 或检查当前 Provider 的模型目录。</span></div>}
    </section> : null}

    {activeTab === "routing" ? <section className="settings-model-panel" data-setting-id="models.routing" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>任务模型路由</h2><p>设置普通执行与规划审查使用的 Provider 和模型。</p></div><span className="settings-state-pill">{providerLocked || modelLocked || reviewModelLocked ? "部分由企业策略管理" : dirty ? "未保存" : activeScope === "workspace" ? "项目设置" : "用户默认"}</span></header>
      <div className="settings-control-grid">
        <div className="settings-control-field" data-setting-id="models.providers" tabIndex={-1}><span>服务商</span><HCodeSelect disabled={providerLocked} searchable ariaLabel="选择模型服务商" value={routeDraft.providerId} options={providerOptions} onChange={(providerId) => {
          const provider = providers.find((item) => item.id === providerId);
          setRouteDraft((current) => ({ ...current, providerId, model: modelLocked ? current.model : provider?.defaultModel || current.model }));
        }} /></div>
        <div className="settings-control-field" data-setting-id="models.defaultModel" tabIndex={-1}><span>默认执行模型</span><HCodeSelect disabled={modelLocked} searchable ariaLabel="选择默认执行模型" value={routeDraft.model} options={modelOptions} onChange={(model) => setRouteDraft((current) => ({ ...current, model }))} /></div>
        <div className="settings-control-field settings-wide-control" data-setting-id="models.planningModel" tabIndex={-1}><span>规划与审查模型</span><HCodeSelect disabled={reviewModelLocked} searchable ariaLabel="选择规划与审查模型" value={routeDraft.reviewModel} options={modelOptions} onChange={(reviewModel) => setRouteDraft((current) => ({ ...current, reviewModel }))} /></div>
      </div>
      <div className="settings-route-summary">
        <Route size={16} />
        <span>普通任务</span><strong>{routeDraft.providerId ? `hcode:${routeDraft.providerId}` : "未选择"} / {routeDraft.model || "未选择"}</strong>
        <span>规划审查</span><strong>{routeDraft.reviewModel || routeDraft.model || "未选择"}</strong>
      </div>
      {providerLocked || modelLocked || reviewModelLocked ? <p className="settings-warning-note">标记为锁定的路由字段由企业托管配置决定，未锁定字段仍可按当前作用域保存。</p> : null}
      <p className="integration-note">{activeScope === "workspace" ? `写入：${workspaceConfigPath || "未选择工作区"}` : "写入用户 Runtime 配置，项目可在当前项目作用域覆盖。"}</p>
      {validationErrors.map((error) => <p className="settings-error-note" key={error}>{error}</p>)}
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section> : null}

    {activeTab === "secrets" ? <section className="settings-model-panel" data-setting-id="models.apiKey" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>API Key 与本机凭据</h2><p>密钥只写入本机加密 Secret 存储，页面不会读取或回显明文。</p></div><span className="settings-card-symbol"><ShieldCheck size={18} /></span></header>
      <div className="settings-secret-editor">
        <div className="settings-control-field"><span>服务商</span><HCodeSelect searchable ariaLabel="选择密钥服务商" value={secretProviderId} options={providerOptions} onChange={setSecretProviderId} /></div>
        <label><span>新的 API Key</span><input type="password" autoComplete="new-password" value={secretValue} onChange={(event) => setSecretValue(event.target.value)} placeholder="只在保存时写入加密存储" /></label>
        <button type="button" disabled={!secretValue.trim()} onClick={() => void saveSecret()}><KeyRound size={13} />保存密钥</button>
      </div>
      <div className="settings-secret-status-list">{providers.map((provider) => {
        const status = secretStatuses.find((entry) => entry.namespace === "hcode" && entry.key === provider.id);
        const configured = provider.kind === "local" || Boolean(status?.configured);
        return <article key={provider.id}>
          <div><strong>{provider.name}</strong><span>{provider.kind === "local" ? "本地 Provider 不需要 API Key" : status?.secretRef || `secret::hcode::${provider.id}`}</span></div>
          <em className={configured ? "is-ready" : ""}>{configured ? "已配置" : "未配置"}</em>
          {configured && provider.kind !== "local" ? <button type="button" aria-label={`删除 ${provider.name} 密钥`} onClick={() => void deleteSecret(provider.id)}><Trash2 size={13} /></button> : null}
        </article>;
      })}</div>
      {secretFeedback ? <p className="integration-note">{secretFeedback}</p> : null}
    </section> : null}

    {activeTab === "advanced" && advancedMode ? <div className="settings-model-advanced" data-setting-id="models.providerConfig" tabIndex={-1}>
      <ProviderRuntimeRestartCard runtime={runtime} />
      <ModelProviderSettings runtime={runtime} />
      <ProviderModelIntelligence runtime={runtime} />
    </div> : null}
  </div>;
}
