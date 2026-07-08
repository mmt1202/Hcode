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

export function ModelProviderSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const draft = createDefaultProviderDraft("deepseek");
  const providers = runtime.providerDefaults?.data ?? [];
  const firstProvider = providers[0];

  return (
    <div className="settings-form-surface">
      <SettingsFieldGroup
        title="模型策略"
        fields={providerFields}
        values={{
          "Default model": runtime.config?.config.model ?? "未配置",
          "Balance URL": firstProvider?.usageNotes.find((note) => note.toLowerCase().includes("balance")) ?? "未从 app-server 返回",
          "Base URL": firstProvider?.baseUrl ?? "未从 app-server 返回",
          "Chat URL / Models URL": firstProvider?.baseUrl ?? "未从 app-server 返回",
          "Extra headers / Extra body": "未从 app-server 返回",
          "Provider preset": firstProvider?.id ?? "未从 app-server 返回",
          "Provider 可用性": runtime.providerConfig?.valid ? "valid" : runtime.providerConfig ? "invalid" : "未读取",
          "Reasoning protocol": firstProvider?.capabilities.join(", ") ?? "未从 app-server 返回",
          "Vision model": firstProvider?.capabilities.includes("vision") ? "supported" : "未从 app-server 返回",
          "Key 状态": runtime.providerConfig?.exists ? "providers.toml exists" : "未配置 providers.toml",
          "规划模型": runtime.config?.config.review_model ?? runtime.config?.config.model ?? "未配置",
          "任务策略": String(runtime.config?.config.model_reasoning_effort ?? "未配置"),
          "默认执行模型": runtime.config?.config.model ?? "未配置",
          "获取模型列表": providers.length > 0 ? `${providers.length} provider presets` : "未返回 provider defaults",
        }}
      />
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
        <pre className="settings-code-block">{runtime.providerConfig?.configToml ?? runtime.errors["hcodeProvider/config/read"] ?? "未读取到 HCode provider 配置。"}</pre>
      </section>
      {runtime.providerConfig?.issues.length ? (
        <section className="settings-field-group">
          <h2>Provider validation issues</h2>
          <pre className="settings-code-block">{JSON.stringify(runtime.providerConfig.issues, null, 2)}</pre>
        </section>
      ) : null}
    </div>
  );
}
