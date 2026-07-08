import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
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
          "Env key 名称": firstProvider?.envKey ?? "未从 provider defaults 返回",
          "Secret ref": firstProvider?.secretRef ?? "未从 provider defaults 返回",
          "Key 是否已配置": runtime.providerConfig?.exists ? "configured" : "missing",
          "Key 来源路径": runtime.connection.codexHome ?? "未连接",
          "企业 secret 管理策略": "providers.toml 仅保存引用",
        }}
      />
      <p className="integration-note">
        provider TOML 只保存引用；禁止 api_key、bearer_token、experimental_bearer_token 明文入库。
      </p>
    </div>
  );
}
