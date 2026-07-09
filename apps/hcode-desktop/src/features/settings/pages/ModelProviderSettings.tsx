import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { HcodeProviderConfigValidateResponse } from "../../../generated/app-server/v2/HcodeProviderConfigValidateResponse";
import type { HcodeProviderProfile } from "../../../generated/app-server/v2/HcodeProviderProfile";
import type { HcodeProviderRecommendation } from "../../../generated/app-server/v2/HcodeProviderRecommendation";
import type { HcodeProviderRecommendResponse } from "../../../generated/app-server/v2/HcodeProviderRecommendResponse";
import type { HcodeProviderTask } from "../../../generated/app-server/v2/HcodeProviderTask";
import type { HcodeSecretValueStatus } from "../../../generated/app-server/v2/HcodeSecretValueStatus";
import { createDefaultProviderDraft } from "../settingsModels";
import { SettingsDataList } from "./SettingsDataList";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

const providerFields = [
  "默认执行模型",
  "规划模型",
  "子代理模型",
  "子代理 reasoning effort",
  "子代理最大深度",
  "任务策略",
  "Provider preset",
  "Model picker",
  "Base URL",
  "Chat URL / Models URL",
  "Default model",
  "Vision model",
  "Reasoning protocol",
  "Extra headers / Extra body",
  "Balance URL",
  "Provider 可用性",
  "Key 状态",
  "一键测试 provider",
  "获取模型列表",
  "Namespace tools",
  "Image generation",
  "Web search",
];

const providerTasks: Array<{ label: string; value: HcodeProviderTask }> = [
  { label: "源码分析", value: "sourceAnalysis" },
  { label: "ArkTS 修复", value: "arkTsFix" },
  { label: "文档检索", value: "documentation" },
  { label: "迁移复刻", value: "migration" },
  { label: "日志诊断", value: "logDiagnosis" },
  { label: "UI 设计", value: "uiDesign" },
];

function providerTemplate(
  providerId: string,
  name: string,
  kind: string,
  baseUrl: string | null,
  defaultModel: string | null,
) {
  const safeProviderId = providerId || "custom";
  const secretRef = `secret::hcode::${safeProviderId}`;
  const credentialLine = kind === "local" ? "" : `secret_ref = "${secretRef}"\n`;
  return `[[providers]]
id = "${safeProviderId}"
name = "${name || safeProviderId}"
kind = "${kind}"
base_url = "${baseUrl ?? ""}"
default_model = "${defaultModel ?? ""}"
${credentialLine}`;
}

function providerTemplateFromProfile(provider: HcodeProviderProfile) {
  return providerTemplate(
    provider.id,
    provider.name,
    provider.kind,
    provider.baseUrl,
    provider.defaultModel,
  );
}

function providerTemplateFromRecommendation(provider: HcodeProviderRecommendation) {
  return providerTemplate(
    provider.providerId,
    provider.name,
    provider.kind,
    "",
    provider.defaultModel,
  );
}

export function ModelProviderSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const draft = createDefaultProviderDraft("deepseek");
  const providers = runtime.providerDefaults?.data ?? [];
  const models = runtime.modelList?.data ?? [];
  const providerLookupKey = providers.map((provider) => provider.id).join("|");
  const firstProvider = providers[0];
  const [selectedProviderId, setSelectedProviderId] = useState(firstProvider?.id ?? "deepseek");
  const selectedProvider = providers.find((provider) => provider.id === selectedProviderId) ?? firstProvider ?? null;
  const initialToml = useMemo(() => {
    if (runtime.providerConfig?.configToml) {
      return runtime.providerConfig.configToml;
    }

    if (firstProvider) {
      return providerTemplateFromProfile(firstProvider);
    }

    return providerTemplate("deepseek", "DeepSeek", "deepSeek", "https://api.deepseek.com/v1", "deepseek-chat");
  }, [firstProvider, runtime.providerConfig?.configToml]);
  const [configToml, setConfigToml] = useState(initialToml);
  const [apiKeyProviderId, setApiKeyProviderId] = useState(firstProvider?.id ?? "deepseek");
  const [apiKeyValue, setApiKeyValue] = useState("");
  const [apiKeyState, setApiKeyState] = useState<string | null>(null);
  const [secretStatuses, setSecretStatuses] = useState<HcodeSecretValueStatus[]>([]);
  const [saveState, setSaveState] = useState<string | null>(null);
  const [validateState, setValidateState] = useState<string | null>(null);
  const [validation, setValidation] = useState<HcodeProviderConfigValidateResponse | null>(null);
  const [routeState, setRouteState] = useState<string | null>(null);
  const [recommendTask, setRecommendTask] = useState<HcodeProviderTask>("sourceAnalysis");
  const [recommendations, setRecommendations] = useState<HcodeProviderRecommendResponse | null>(null);
  const [recommendState, setRecommendState] = useState<string | null>(null);

  useEffect(() => {
    setConfigToml(initialToml);
  }, [initialToml]);

  useEffect(() => {
    if (firstProvider?.id) {
      setSelectedProviderId((current) =>
        providers.some((provider) => provider.id === current) ? current : firstProvider.id,
      );
      setApiKeyProviderId((current) =>
        providers.some((provider) => provider.id === current) ? current : firstProvider.id,
      );
    }
  }, [firstProvider?.id, providerLookupKey]);

  useEffect(() => {
    const lookups = providers.map((provider) => ({
      key: provider.id,
      namespace: "hcode",
    }));
    if (!lookups.length) {
      setSecretStatuses([]);
      return;
    }

    let cancelled = false;
    runtime.readSecretValueStatus({ secrets: lookups })
      .then((response) => {
        if (!cancelled) {
          setSecretStatuses(response.statuses);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSecretStatuses([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [providerLookupKey, runtime.readSecretValueStatus]);

  async function saveProviderConfig() {
    setSaveState("正在保存到 app-server...");
    try {
      const response = await runtime.saveProviderConfig(configToml);
      setSaveState(response.valid
        ? `已保存 ${response.providerCount} 个 provider`
        : `配置未通过校验：${response.issues.length} 个问题`);
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "保存失败");
    }
  }

  async function validateProviderConfig() {
    setValidateState("正在调用 hcodeProvider/config/validate...");
    try {
      const response = await runtime.validateProviderConfig(configToml);
      setValidation(response);
      setValidateState(response.valid
        ? `配置有效：${response.providerCount} 个 provider`
        : `配置未通过：${response.issues.length} 个问题`);
    } catch (error) {
      setValidateState(error instanceof Error ? error.message : "Provider 配置校验失败");
    }
  }

  async function applyDefaultRoute(provider: HcodeProviderProfile | HcodeProviderRecommendation | null) {
    if (!provider) {
      setRouteState("请选择 provider");
      return;
    }

    const providerId = "providerId" in provider ? provider.providerId : provider.id;
    setRouteState(`正在应用 hcode:${providerId}...`);
    const defaultModel = provider.defaultModel?.trim() ?? "";
    try {
      const providerResponse = await runtime.writeConfigValue({
        expectedVersion: null,
        filePath: null,
        keyPath: "model_provider",
        mergeStrategy: "replace",
        value: `hcode:${providerId}`,
      });
      if (defaultModel) {
        await runtime.writeConfigValue({
          expectedVersion: null,
          filePath: null,
          keyPath: "model",
          mergeStrategy: "replace",
          value: defaultModel,
        });
      }
      setRouteState(defaultModel
        ? `已应用 hcode:${providerId} / ${defaultModel} 到 ${providerResponse.filePath}`
        : `已应用 hcode:${providerId} 到 ${providerResponse.filePath}`);
    } catch (error) {
      setRouteState(error instanceof Error ? error.message : "默认模型路由保存失败");
    }
  }

  async function saveProviderApiKey() {
    const providerId = apiKeyProviderId.trim();
    if (!providerId || !apiKeyValue.trim()) {
      setApiKeyState("Provider ID 和 API Key 都必须填写");
      return;
    }

    setApiKeyState("正在写入本机加密 secrets...");
    try {
      const response = await runtime.saveSecretValue({
        key: providerId,
        namespace: "hcode",
        value: apiKeyValue.trim(),
      });
      const status = await runtime.readSecretValueStatus({
        secrets: [{ key: providerId, namespace: "hcode" }],
      });
      setSecretStatuses((previous) => [
        ...previous.filter((entry) => entry.namespace !== "hcode" || entry.key !== providerId),
        ...status.statuses,
      ]);
      setApiKeyValue("");
      setApiKeyState(response.stored ? `已保存 ${response.secretRef}` : "保存未完成");
    } catch (error) {
      setApiKeyState(error instanceof Error ? error.message : "保存 API Key 失败");
    }
  }

  async function recommendProvider() {
    setRecommendState("正在调用 hcodeProvider/recommend...");
    try {
      const response = await runtime.recommendProvider({
        configToml,
        task: recommendTask,
      });
      setRecommendations(response);
      setRecommendState(`已返回 ${response.recommendations.length} 个推荐`);
    } catch (error) {
      setRecommendState(error instanceof Error ? error.message : "推荐失败");
    }
  }

  function applyRecommendationDraft(provider: HcodeProviderRecommendation) {
    setConfigToml(providerTemplateFromRecommendation(provider));
    setApiKeyProviderId(provider.providerId);
    setSaveState(`已加载 ${provider.name} 推荐配置草稿`);
  }

  function selectProvider(providerId: string) {
    const provider = providers.find((item) => item.id === providerId) ?? null;
    setSelectedProviderId(providerId);
    setApiKeyProviderId(providerId);
    if (provider) {
      setConfigToml(providerTemplateFromProfile(provider));
      setSaveState(`已加载 ${provider.name} provider preset`);
    }
  }

  return (
    <div className="settings-form-surface">
      <SettingsFieldGroup
        title="模型策略"
        fields={providerFields}
        values={{
          "Default model": runtime.config?.config.model ?? firstProvider?.defaultModel ?? "未配置",
          "Balance URL": firstProvider?.usageNotes.find((note) => note.toLowerCase().includes("balance")) ?? "provider 未配置",
          "Base URL": firstProvider?.baseUrl ?? "未配置",
          "Chat URL / Models URL": firstProvider?.baseUrl ?? "未配置",
          "Extra headers / Extra body": "未配置",
          "Provider preset": firstProvider?.id ?? "未返回",
          "Provider 可用性": runtime.providerConfig?.valid ? "valid" : runtime.providerConfig ? "invalid" : "未读取",
          "Reasoning protocol": firstProvider?.capabilities.join(", ") ?? "未声明",
          "Vision model": firstProvider?.capabilities.includes("vision") ? "supported" : "provider 未声明",
          "Key 状态": secretStatuses.some((status) => status.configured) ? "本机 secret 已配置" : "未配置本机 secret",
          "Image generation": runtime.modelProviderCapabilities?.imageGeneration ? "supported" : "not advertised",
          "Model picker": models.length > 0 ? `${models.length} models` : "未返回",
          "Namespace tools": runtime.modelProviderCapabilities?.namespaceTools ? "supported" : "not advertised",
          "规划模型": runtime.config?.config.review_model ?? runtime.config?.config.model ?? "未配置",
          "任务策略": String(runtime.config?.config.model_reasoning_effort ?? "未配置"),
          "默认执行模型": runtime.config?.config.model ?? firstProvider?.defaultModel ?? "未配置",
          "获取模型列表": providers.length > 0 ? `${providers.length} provider presets` : "未返回 provider defaults",
          "Web search": runtime.modelProviderCapabilities?.webSearch ? "supported" : "not advertised",
          "一键测试 provider": validation ? (validation.valid ? "validate passed" : `${validation.issues.length} issues`) : "可校验",
        }}
      />

      <section className="settings-field-group provider-route-panel">
        <header className="settings-card-header">
          <div>
            <h2>默认模型路由</h2>
            <p>
              将 HCode provider 写入真实 <code>config/value/write</code>，新线程使用
              <code> hcode:&lt;providerId&gt;</code>，不触发 Codex/OpenAI 登录。
            </p>
          </div>
          <button type="button" onClick={() => void applyDefaultRoute(selectedProvider)}>
            应用当前 Provider
          </button>
        </header>
        <div className="settings-inline-form single">
          <label>
            <span>Provider preset</span>
            <select value={selectedProviderId} onChange={(event) => selectProvider(event.target.value)}>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name} · hcode:{provider.id}
                </option>
              ))}
              {!providers.length ? <option value="deepseek">DeepSeek · hcode:deepseek</option> : null}
            </select>
          </label>
        </div>
        <div className="settings-metric-row">
          <div>
            <span>Current provider</span>
            <strong>{runtime.config?.config.model_provider ?? "未配置"}</strong>
          </div>
          <div>
            <span>Selected route</span>
            <strong>{selectedProvider ? `hcode:${selectedProvider.id}` : "未选择"}</strong>
          </div>
          <div>
            <span>Current model</span>
            <strong>{runtime.config?.config.model ?? "未配置"}</strong>
          </div>
          <div>
            <span>Selected model</span>
            <strong>{selectedProvider?.defaultModel ?? "未返回"}</strong>
          </div>
        </div>
        {routeState ? <p className="integration-note">{routeState}</p> : null}
      </section>

      <section className="settings-field-group provider-config-editor">
        <header className="settings-card-header">
          <div>
            <h2>Provider 配置</h2>
            <p>
              通过真实 <code>hcodeProvider/config/write</code> 保存到 app-server。这里只保存
              <code> env_key </code> 或 <code> secret_ref </code> 引用，不保存明文 API Key。
            </p>
          </div>
          <button type="button" onClick={() => void saveProviderConfig()}>
            保存配置
          </button>
          <button type="button" onClick={() => void validateProviderConfig()}>
            校验配置
          </button>
        </header>
        <textarea
          aria-label="HCode provider TOML"
          className="settings-toml-editor"
          value={configToml}
          onChange={(event) => setConfigToml(event.target.value)}
        />
        {saveState ? <p className="integration-note">{saveState}</p> : null}
        {validateState ? <p className="integration-note">{validateState}</p> : null}
      </section>

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Provider API Key</h2>
            <p>
              API Key 通过真实 <code>hcodeSecrets/value/write</code> 写入本机加密 secrets；
              <code> providers.toml </code> 只保存 <code>secret_ref</code>。
            </p>
          </div>
          <button type="button" onClick={() => void saveProviderApiKey()}>
            保存 Key
          </button>
        </header>
        <div className="settings-inline-form">
          <label>
            <span>Provider ID</span>
            <select value={apiKeyProviderId} onChange={(event) => setApiKeyProviderId(event.target.value)}>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                </option>
              ))}
              {!providers.length ? <option value="deepseek">DeepSeek</option> : null}
            </select>
          </label>
          <label>
            <span>API Key</span>
            <input
              autoComplete="off"
              type="password"
              value={apiKeyValue}
              onChange={(event) => setApiKeyValue(event.target.value)}
            />
          </label>
        </div>
        {apiKeyState ? <p className="integration-note">{apiKeyState}</p> : null}
      </section>

      <SettingsDataList
        title="Codex model picker"
        emptyLabel={runtime.errors["model/list"] ?? "app-server 未返回 model/list。"}
        items={models.map((model) => ({
          id: model.id,
          label: model.displayName,
          meta: model.description,
          status: model.isDefault ? "default" : model.hidden ? "hidden" : "available",
          details: [
            `Model: ${model.model}`,
            `Reasoning: ${model.supportedReasoningEfforts.map((effort) => effort.reasoningEffort).join(", ") || "none"}`,
            `Default effort: ${model.defaultReasoningEffort}`,
            `Input: ${model.inputModalities.join(", ") || "text"}`,
            `Service tiers: ${model.serviceTiers.map((tier) => tier.id).join(", ") || "none"}`,
          ],
          badges: [
            model.isDefault ? "default" : "model",
            model.supportsPersonality ? "personality" : "standard",
            ...model.inputModalities.slice(0, 3),
          ],
        }))}
      />

      <SettingsDataList
        title="HCode provider defaults"
        emptyLabel={runtime.errors["hcodeProvider/defaults/list"] ?? "app-server 未返回 provider defaults。"}
        items={providers.map((provider) => ({
          id: provider.id,
          label: provider.name,
          meta: `${provider.kind} ${provider.baseUrl ?? "local"}`,
          status: provider.defaultModel ?? provider.envKey ?? provider.secretRef ?? "no model",
          details: [
            `route: hcode:${provider.id}`,
            `secret: ${provider.secretRef ?? `secret::hcode::${provider.id}`}`,
            `env: ${provider.envKey ?? "未返回"}`,
            `priority: ${provider.priority ?? "未返回"}`,
          ],
          badges: provider.capabilities.slice(0, 5),
        }))}
      />

      <SettingsDataList
        title="Provider validation"
        emptyLabel="尚未校验当前 Provider TOML。"
        items={(validation?.issues ?? runtime.providerConfig?.issues ?? []).map((issue, index) => ({
          id: `${issue.providerId ?? "global"}:${issue.field}:${index}`,
          label: issue.providerId ?? "全局配置",
          meta: issue.message,
          status: issue.field,
          badges: ["hcodeProvider/config/validate"],
        }))}
      />

      <SettingsDataList
        title="Provider secret status"
        emptyLabel="尚未读取到 provider secret 状态。"
        items={secretStatuses.map((status) => ({
          id: `${status.namespace}:${status.key}`,
          label: status.secretRef,
          meta: status.source,
          status: status.configured ? "已配置" : "缺失",
        }))}
      />

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Provider 推荐</h2>
            <p>
              通过真实 <code>hcodeProvider/recommend</code> 按任务推荐 provider，不走 Codex 账号。
            </p>
          </div>
          <button type="button" onClick={() => void recommendProvider()}>
            获取推荐
          </button>
        </header>
        <div className="settings-chip-row">
          {providerTasks.map((task) => (
            <button
              aria-pressed={recommendTask === task.value}
              key={task.value}
              type="button"
              onClick={() => setRecommendTask(task.value)}
            >
              {task.label}
            </button>
          ))}
        </div>
        {recommendState ? <p className="integration-note">{recommendState}</p> : null}
      </section>

      <SettingsDataList
        title="Provider recommendations"
        emptyLabel="尚未调用真实 provider 推荐。"
        items={(recommendations?.recommendations ?? []).map((provider) => ({
          id: provider.providerId,
          label: provider.name,
          meta: provider.reasons.join("；"),
          status: `${provider.score} · ${provider.defaultModel ?? "未返回默认模型"}`,
          badges: [provider.kind, recommendations?.task ?? recommendTask],
        }))}
      />

      {recommendations?.recommendations.length ? (
        <section className="settings-field-group">
          <h2>应用推荐结果</h2>
          <div className="settings-data-list">
            {recommendations.recommendations.map((provider) => (
              <article className="settings-data-row" key={`${provider.providerId}:action`}>
                <div>
                  <strong>{provider.name}</strong>
                  <p>{provider.reasons.join("；")}</p>
                  <div className="settings-chip-row">
                    <span>{provider.kind}</span>
                    <span>{provider.defaultModel ?? "未返回默认模型"}</span>
                    <span>score {provider.score}</span>
                  </div>
                </div>
                <div className="settings-row-actions">
                  <button type="button" onClick={() => applyRecommendationDraft(provider)}>
                    写入编辑器
                  </button>
                  <button type="button" onClick={() => void applyDefaultRoute(provider)}>
                    设为默认
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="settings-field-group">
        <h2>HCode provider namespace</h2>
        <p>
          当前 provider 示例使用 <code>{draft.modelProvider}</code> 和 <code>{draft.secretRef}</code>。
          HCode 默认路径不依赖 Codex/OpenAI 登录。
        </p>
      </section>

      {runtime.providerConfig?.issues.length ? (
        <section className="settings-field-group">
          <h2>Provider validation issues</h2>
          <div className="settings-data-list">
            {runtime.providerConfig.issues.map((issue, index) => (
              <article className="settings-data-row" key={`${issue.providerId ?? "global"}-${issue.field}-${index}`}>
                <div>
                  <strong>{issue.providerId ?? "全局配置"}</strong>
                  <p>{issue.field}</p>
                </div>
                <span>{issue.message}</span>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
