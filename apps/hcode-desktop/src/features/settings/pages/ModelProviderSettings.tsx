import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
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
];

function providerTemplate(
  providerId: string,
  baseUrl: string | null,
  defaultModel: string | null,
  envKey: string | null,
) {
  const safeProviderId = providerId || "custom";
  const key = envKey ?? `${safeProviderId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY`;
  return `[providers.${safeProviderId}]\nbase_url = "${baseUrl ?? ""}"\ndefault_model = "${defaultModel ?? ""}"\nenv_key = "${key}"\n`;
}

export function ModelProviderSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const draft = createDefaultProviderDraft("deepseek");
  const providers = runtime.providerDefaults?.data ?? [];
  const firstProvider = providers[0];
  const initialToml = useMemo(() => {
    if (runtime.providerConfig?.configToml) {
      return runtime.providerConfig.configToml;
    }

    if (firstProvider) {
      return providerTemplate(
        firstProvider.id,
        firstProvider.baseUrl,
        firstProvider.defaultModel,
        firstProvider.envKey,
      );
    }

    return providerTemplate("deepseek", "https://api.deepseek.com", "deepseek-chat", "DEEPSEEK_API_KEY");
  }, [firstProvider, runtime.providerConfig?.configToml]);
  const [configToml, setConfigToml] = useState(initialToml);
  const [saveState, setSaveState] = useState<string | null>(null);

  useEffect(() => {
    setConfigToml(initialToml);
  }, [initialToml]);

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

  return (
    <div className="settings-form-surface">
      <SettingsFieldGroup
        title="模型策略"
        fields={providerFields}
        values={{
          "Default model": runtime.config?.config.model ?? firstProvider?.defaultModel ?? "未配置",
          "Balance URL": firstProvider?.usageNotes.find((note) => note.toLowerCase().includes("balance")) ?? "待 provider 扩展字段",
          "Base URL": firstProvider?.baseUrl ?? "待配置",
          "Chat URL / Models URL": firstProvider?.baseUrl ?? "待配置",
          "Extra headers / Extra body": "待 provider schema 扩展",
          "Provider preset": firstProvider?.id ?? "等待 app-server API",
          "Provider 可用性": runtime.providerConfig?.valid ? "valid" : runtime.providerConfig ? "invalid" : "未读取",
          "Reasoning protocol": firstProvider?.capabilities.join(", ") ?? "等待 app-server API",
          "Vision model": firstProvider?.capabilities.includes("vision") ? "supported" : "待 provider 声明",
          "Key 状态": runtime.providerConfig?.exists ? "providers.toml exists" : "未配置 providers.toml",
          "规划模型": runtime.config?.config.review_model ?? runtime.config?.config.model ?? "未配置",
          "任务策略": String(runtime.config?.config.model_reasoning_effort ?? "未配置"),
          "默认执行模型": runtime.config?.config.model ?? firstProvider?.defaultModel ?? "未配置",
          "获取模型列表": providers.length > 0 ? `${providers.length} provider presets` : "等待 provider defaults API",
        }}
      />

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
        </header>
        <textarea
          aria-label="HCode provider TOML"
          className="settings-toml-editor"
          value={configToml}
          onChange={(event) => setConfigToml(event.target.value)}
        />
        {saveState ? <p className="integration-note">{saveState}</p> : null}
      </section>

      <SettingsDataList
        title="HCode provider defaults"
        emptyLabel={runtime.errors["hcodeProvider/defaults/list"] ?? "app-server 未返回 provider defaults。"}
        items={providers.map((provider) => ({
          id: provider.id,
          label: provider.name,
          meta: `${provider.kind} ${provider.baseUrl ?? "local"}`,
          status: provider.defaultModel ?? provider.envKey ?? provider.secretRef ?? "no model",
        }))}
      />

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
