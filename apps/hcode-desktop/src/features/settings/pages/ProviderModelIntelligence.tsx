import { Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SegmentedControl } from "../../../ui/select";
import {
  onUserModelsChanged,
  parseReasoningEfforts,
  readUserModels,
  removeUserModel,
  upsertUserModel,
  writeUserModels,
  type UserModelDefinition,
} from "../../models/userModels";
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

type UserModelDraft = {
  description: string;
  displayName: string;
  model: string;
  reasoningEfforts: string;
};

const emptyUserModelDraft = (): UserModelDraft => ({
  description: "",
  displayName: "",
  model: "",
  reasoningEfforts: "low, medium, high",
});

export function ProviderModelIntelligence({ runtime }: { runtime: AppServerRuntimeController }) {
  const providers = runtime.providerDefaults?.data ?? [];
  const catalogModels = runtime.modelList?.data ?? [];
  const modelNames = useMemo(() => catalogModels.map((item) => item.model || item.id), [catalogModels]);
  const chatModels = useMemo(() => providerModelCandidates([], modelNames), [modelNames]);
  const inferredVision = useMemo(() => inferredVisionModels(chatModels), [chatModels]);
  const defaultModel = providerDefaultModel(String(runtime.config?.config.model ?? ""), chatModels);
  const [reasoningPreferences, setReasoningPreferences] = useState(readReasoningPreferences);
  const [userModels, setUserModels] = useState(readUserModels);
  const [userModelDraft, setUserModelDraft] = useState<UserModelDraft>(emptyUserModelDraft);
  const [userModelStatus, setUserModelStatus] = useState<string | null>(null);
  const reasoningLevels = useMemo(() => [...new Set(catalogModels.flatMap((model) => model.supportedReasoningEfforts.map((item) => item.reasoningEffort)))], [catalogModels]);
  const runtimeModelIds = useMemo(() => new Set(catalogModels.map((model) => model.model)), [catalogModels]);

  useEffect(() => onReasoningPreferencesChanged(setReasoningPreferences), []);
  useEffect(() => onUserModelsChanged(setUserModels), []);

  function setReasoningMode(mode: ReasoningDisplayMode) {
    setReasoningPreferences(writeReasoningPreferences({ mode }));
  }

  function addUserModel() {
    const model = userModelDraft.model.trim();
    if (!model) {
      setUserModelStatus("请填写模型 ID，例如 gpt-5.4 或 company-model-v2");
      return;
    }
    const nextModel: UserModelDefinition = {
      id: `user:${model}`,
      model,
      displayName: userModelDraft.displayName.trim() || model,
      description: userModelDraft.description.trim() || "用户添加的兼容模型",
      reasoningEfforts: parseReasoningEfforts(userModelDraft.reasoningEfforts),
    };
    const saved = writeUserModels(upsertUserModel(userModels, nextModel));
    setUserModels(saved);
    setUserModelDraft(emptyUserModelDraft());
    setUserModelStatus(runtimeModelIds.has(model)
      ? "该模型已存在于 Runtime 目录，Composer 会优先使用 Runtime 元数据。"
      : `已添加 ${nextModel.displayName}`);
  }

  function deleteUserModel(id: string) {
    const saved = writeUserModels(removeUserModel(userModels, id));
    setUserModels(saved);
    setUserModelStatus("已从用户模型列表移除");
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
      <header className="settings-card-header"><div><h2>用户模型</h2><p>将 Provider 支持但尚未出现在 Runtime 目录中的模型加入 Composer。这里只保存模型标识和展示信息，实际请求仍由当前 Provider 处理。</p></div><button className="settings-button-primary" type="button" onClick={addUserModel}><Plus size={13} />添加模型</button></header>
      <div className="settings-user-model-form">
        <label><span>模型 ID</span><input value={userModelDraft.model} onChange={(event) => setUserModelDraft((current) => ({ ...current, model: event.target.value }))} placeholder="例如 company-reasoner-v2" /></label>
        <label><span>显示名称</span><input value={userModelDraft.displayName} onChange={(event) => setUserModelDraft((current) => ({ ...current, displayName: event.target.value }))} placeholder="留空则使用模型 ID" /></label>
        <label className="settings-user-model-description"><span>说明</span><input value={userModelDraft.description} onChange={(event) => setUserModelDraft((current) => ({ ...current, description: event.target.value }))} placeholder="用于 Composer 模型列表的一行说明" /></label>
        <label className="settings-user-model-efforts"><span>推理层级</span><input value={userModelDraft.reasoningEfforts} onChange={(event) => setUserModelDraft((current) => ({ ...current, reasoningEfforts: event.target.value }))} placeholder="minimal, low, medium, high, xhigh" /></label>
      </div>
      {userModelStatus ? <p className="integration-note">{userModelStatus}</p> : null}
      <div className="settings-data-list settings-user-model-list">
        {userModels.map((model) => <article className="settings-data-row" key={model.id}>
          <div><strong>{model.displayName}</strong><p>{model.description}</p><div className="settings-chip-row"><span>{model.model}</span><span>用户模型</span>{model.reasoningEfforts.map((effort) => <span key={effort}>{reasoningEffortLabel(effort)}</span>)}{runtimeModelIds.has(model.model) ? <span>Runtime 已存在</span> : null}</div></div>
          <div className="settings-row-actions"><button className="settings-danger-button" type="button" onClick={() => deleteUserModel(model.id)}><Trash2 size={12} />移除</button></div>
        </article>)}
        {!userModels.length ? <p className="integration-note">尚未添加用户模型。Composer 当前只显示 Runtime 返回的模型。</p> : null}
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
      <p className="integration-note">Composer 的模型列表由 Runtime 模型和用户模型合并生成；推理层级仍以当前模型实际支持的能力为准。</p>
    </section>
  </div>;
}
