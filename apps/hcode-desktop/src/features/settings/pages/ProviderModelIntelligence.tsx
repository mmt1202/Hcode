import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SegmentedControl } from "../../../ui/select";
import {
  onReasoningPreferencesChanged,
  readReasoningPreferences,
  reasoningEffortLabel,
  writeReasoningPreferences,
  type ReasoningDisplayMode,
} from "../../reasoning/reasoningPreferences";
import {
  apiKeyEnvFromProviderName,
  inferredVisionModels,
  providerDefaultModel,
  providerIsConfigured,
  providerModelCandidates,
} from "../../providers/providerModels";

export function ProviderModelIntelligence({ runtime }: { runtime: AppServerRuntimeController }) {
  const providers = runtime.providerDefaults?.data ?? [];
  const catalogModels = runtime.modelList?.data ?? [];
  const modelNames = useMemo(() => catalogModels.map((item) => item.model || item.id), [catalogModels]);
  const chatModels = useMemo(() => providerModelCandidates([], modelNames), [modelNames]);
  const inferredVision = useMemo(() => inferredVisionModels(chatModels), [chatModels]);
  const defaultModel = providerDefaultModel(String(runtime.config?.config.model ?? ""), chatModels);
  const [reasoningPreferences, setReasoningPreferences] = useState(readReasoningPreferences);
  const reasoningLevels = useMemo(() => [...new Set(catalogModels.flatMap((model) => model.supportedReasoningEfforts.map((item) => item.reasoningEffort)))], [catalogModels]);

  useEffect(() => onReasoningPreferencesChanged(setReasoningPreferences), []);

  function setReasoningMode(mode: ReasoningDisplayMode) {
    setReasoningPreferences(writeReasoningPreferences({ mode }));
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>Provider 模型智能识别</h2><p>基于 Runtime 模型目录进行去重、非聊天模型过滤和视觉模型推断；不会替换 Provider TOML 权威配置。</p></div><button type="button" onClick={() => void runtime.refreshCapabilityState()}>刷新目录</button></header>
      <div className="settings-metric-row">
        <div><span>Runtime models</span><strong>{modelNames.length}</strong></div>
        <div><span>Chat candidates</span><strong>{chatModels.length}</strong></div>
        <div><span>Vision inferred</span><strong>{inferredVision.length}</strong></div>
        <div><span>Default</span><strong>{defaultModel || "--"}</strong></div>
      </div>
      <div className="settings-data-list">
        {providers.map((provider) => {
          const keySet = runtime.secrets?.secrets.some((secret) => secret.namespace === "hcode" && secret.key === provider.id) ?? false;
          const configured = providerIsConfigured({ requiresKey: Boolean(provider.envKey), keySet });
          return <article className="settings-data-row" key={provider.id}><div><strong>{provider.name}</strong><p>{provider.baseUrl ?? "本地 Provider"}</p><div className="settings-chip-row"><span>{provider.kind}</span><span>{configured ? "configured" : "key required"}</span><span>{provider.envKey ?? apiKeyEnvFromProviderName(provider.name || provider.id)}</span></div></div><div><code>{provider.defaultModel ?? "no default model"}</code></div></article>;
        })}
        {!providers.length ? <p className="integration-note">Runtime 尚未返回 Provider presets。</p> : null}
      </div>
      <div className="settings-provider-model-groups">
        <div><h3>聊天模型</h3><div className="settings-chip-row">{chatModels.slice(0, 30).map((model) => <span key={model}>{model}</span>)}</div>{chatModels.length > 30 ? <p className="integration-note">另有 {chatModels.length - 30} 个模型未展开。</p> : null}</div>
        <div><h3>推断视觉模型</h3><div className="settings-chip-row">{inferredVision.map((model) => <span key={model}>{model}</span>)}{!inferredVision.length ? <span>未推断到视觉模型</span> : null}</div></div>
      </div>
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>Composer 推理强度体验</h2><p>决定 Composer 中展示常用的低、中、高，还是展示当前模型提供的全部推理层级。它只影响界面展示，不修改模型能力。</p></div></header>
      <div className="settings-control-field">
        <span>推理层级显示模式</span>
        <SegmentedControl
          value={reasoningPreferences.mode}
          onChange={setReasoningMode}
          options={[
            { value: "simple", label: "简洁", description: "低 / 中 / 高" },
            { value: "advanced", label: "高级", description: "显示全部层级" },
          ]}
        />
      </div>
      <div className="settings-metric-row">
        <div><span>当前模式</span><strong>{reasoningPreferences.mode === "simple" ? "简洁" : "高级"}</strong></div>
        <div><span>Runtime 层级</span><strong>{reasoningLevels.length || 3}</strong></div>
        <div><span>简洁模式</span><strong>3 层</strong></div>
        <div><span>高级模式</span><strong>全部</strong></div>
      </div>
      <div className="settings-chip-row">{(reasoningLevels.length ? reasoningLevels : ["low", "medium", "high"]).map((level) => <span key={level}>{reasoningEffortLabel(level)}</span>)}</div>
      <p className="integration-note">模型列表由 Runtime 动态返回。需要新增、删除或修改模型时，请在本页上方的 Provider 配置中编辑并刷新模型目录。</p>
    </section>
  </div>;
}
