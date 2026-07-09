import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsDataList } from "./SettingsDataList";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

export function SecretsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const firstProvider = runtime.providerDefaults?.data[0];

  return (
    <div className="settings-form-surface">
      <SettingsFieldGroup
        title="密钥引用"
        fields={[
          "Env key 名称",
          "Secret ref",
          "Key 是否已配置",
          "Key 来源路径",
          "设置 key",
          "清除 key",
          "检查配置污染",
          "企业 secret 管理策略",
        ]}
        values={{
          "Env key 名称": firstProvider?.envKey ?? runtime.secrets?.secrets[0]?.envVar ?? "未从 provider defaults 返回",
          "Secret ref": firstProvider?.secretRef ?? "等待 secret_ref 配置",
          "Key 是否已配置": runtime.secrets ? `${runtime.secrets.secrets.length} secret refs` : runtime.providerConfig?.exists ? "provider config exists" : "missing",
          "Key 来源路径": runtime.connection.codexHome ?? "未连接",
          "企业 secret 管理策略": "providers.toml 仅保存引用",
        }}
      />
      <SettingsDataList
        title="HCode secret refs"
        emptyLabel={runtime.errors["hcodeSecrets/read"] ?? "尚未配置 HCode secret refs。"}
        items={(runtime.secrets?.secrets ?? []).map((secret) => ({
          id: `${secret.namespace}:${secret.key}`,
          label: `${secret.namespace}.${secret.key}`,
          meta: "env var reference",
          status: secret.envVar,
        }))}
      />
      <p className="integration-note">
        provider TOML 只保存引用；禁止 api_key、bearer_token、experimental_bearer_token 明文入库。
      </p>
    </div>
  );
}
