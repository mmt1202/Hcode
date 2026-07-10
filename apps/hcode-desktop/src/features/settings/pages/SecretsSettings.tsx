import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { HcodeSecretEntry } from "../../../generated/app-server/v2/HcodeSecretEntry";
import type { HcodeSecretValueStatus } from "../../../generated/app-server/v2/HcodeSecretValueStatus";
import { SettingsDataList } from "./SettingsDataList";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

export function SecretsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const firstProvider = runtime.providerDefaults?.data[0];
  const initialEntry: HcodeSecretEntry = {
    envVar: firstProvider?.envKey ?? "HCODE_API_KEY",
    key: firstProvider?.id ?? "model-key",
    namespace: "hcode",
  };
  const [entry, setEntry] = useState<HcodeSecretEntry>(initialEntry);
  const [secretValue, setSecretValue] = useState("");
  const [valueStatuses, setValueStatuses] = useState<HcodeSecretValueStatus[]>([]);
  const [saveState, setSaveState] = useState<string | null>(null);
  const valueStatusKey = [
    ...(runtime.secrets?.secrets ?? []).map((secret) => `${secret.namespace}:${secret.key}`),
    ...(runtime.providerDefaults?.data ?? []).map((provider) => `hcode:${provider.id}`),
  ].join("|");

  useEffect(() => {
    setEntry((previous) => ({
      envVar: previous.envVar || initialEntry.envVar,
      key: previous.key || initialEntry.key,
      namespace: previous.namespace || initialEntry.namespace,
    }));
  }, [initialEntry.envVar, initialEntry.key, initialEntry.namespace]);

  useEffect(() => {
    const seen = new Set<string>();
    const secrets = [
      ...(runtime.secrets?.secrets ?? []).map((secret) => ({
        key: secret.key,
        namespace: secret.namespace,
      })),
      ...(runtime.providerDefaults?.data ?? []).map((provider) => ({
        key: provider.id,
        namespace: "hcode",
      })),
    ].filter((secret) => {
      const id = `${secret.namespace}:${secret.key}`;
      if (seen.has(id)) {
        return false;
      }
      seen.add(id);
      return true;
    });
    if (!secrets.length) {
      setValueStatuses([]);
      return;
    }

    let cancelled = false;
    runtime.readSecretValueStatus({ secrets })
      .then((response) => {
        if (!cancelled) {
          setValueStatuses(response.statuses);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setValueStatuses([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [runtime.readSecretValueStatus, valueStatusKey]);

  async function saveSecretRef() {
    const nextEntry = {
      envVar: entry.envVar.trim(),
      key: entry.key.trim(),
      namespace: entry.namespace.trim(),
    };
    if (!nextEntry.namespace || !nextEntry.key || !nextEntry.envVar) {
      setSaveState("namespace、key、env var 都必须填写");
      return;
    }

    const existing = runtime.secrets?.secrets ?? [];
    const secrets = [
      ...existing.filter((secret) => secret.namespace !== nextEntry.namespace || secret.key !== nextEntry.key),
      nextEntry,
    ];

    setSaveState("正在调用 hcodeSecrets/write...");
    try {
      const response = await runtime.saveSecrets({ secrets });
      setSaveState(`已保存 ${response.writtenCount} 个 secret ref`);
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "保存 secret ref 失败");
    }
  }

  async function saveManagedSecret() {
    const namespace = entry.namespace.trim();
    const key = entry.key.trim();
    if (!namespace || !key || !secretValue.trim()) {
      setSaveState("namespace、key、API Key 都必须填写");
      return;
    }

    setSaveState("正在写入本机加密 secret...");
    try {
      const response = await runtime.saveSecretValue({
        key,
        namespace,
        value: secretValue.trim(),
      });
      const status = await runtime.readSecretValueStatus({
        secrets: [{ key, namespace }],
      });
      setValueStatuses((previous) => [
        ...previous.filter((item) => item.namespace !== namespace || item.key !== key),
        ...status.statuses,
      ]);
      setSecretValue("");
      setSaveState(response.stored ? `已保存 ${response.secretRef}` : "保存未完成");
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "保存 secret value 失败");
    }
  }

  async function removeSecretRef(secretToRemove: HcodeSecretEntry) {
    setSaveState("正在删除 secret ref...");
    try {
      const response = await runtime.saveSecrets({
        secrets: (runtime.secrets?.secrets ?? []).filter(
          (secret) => secret.namespace !== secretToRemove.namespace || secret.key !== secretToRemove.key,
        ),
      });
      setSaveState(`已保存 ${response.writtenCount} 个 secret ref`);
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "删除 secret ref 失败");
    }
  }

  async function removeManagedSecret(secretToRemove: HcodeSecretValueStatus) {
    setSaveState("正在删除本机加密 secret...");
    try {
      const response = await runtime.deleteSecretValue({
        key: secretToRemove.key,
        namespace: secretToRemove.namespace,
      });
      setValueStatuses((previous) =>
        previous.map((item) =>
          item.namespace === secretToRemove.namespace && item.key === secretToRemove.key
            ? { ...item, configured: false, source: response.deleted ? "missing" : item.source }
            : item,
        ),
      );
      setSaveState(response.deleted ? `已删除 ${response.secretRef}` : `${response.secretRef} 未删除`);
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "删除 secret value 失败");
    }
  }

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
          "Secret ref": firstProvider?.secretRef ?? `secret::hcode::${firstProvider?.id ?? entry.key}`,
          "Key 是否已配置": valueStatuses.some((status) => status.configured) ? "本机 secret 已配置" : runtime.providerConfig?.exists ? "provider config exists" : "missing",
          "Key 来源目录": runtime.connection.codexHome ?? "未连接",
          "企业 secret 管理策略": "providers.toml 仅保存 secret_ref；真实 key 写入本机加密 secrets",
        }}
      />

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>写入本机加密 Key</h2>
            <p>
              API Key 通过真实 <code>hcodeSecrets/value/write</code> 写入 app-server 的本机加密
              secrets，不回显明文。
            </p>
          </div>
          <button type="button" onClick={() => void saveManagedSecret()}>
            保存 Key
          </button>
        </header>
        <div className="settings-inline-form">
          <label>
            <span>Namespace</span>
            <input
              value={entry.namespace}
              onChange={(event) => setEntry((previous) => ({ ...previous, namespace: event.target.value }))}
            />
          </label>
          <label>
            <span>Key</span>
            <input
              value={entry.key}
              onChange={(event) => setEntry((previous) => ({ ...previous, key: event.target.value }))}
            />
          </label>
          <label>
            <span>API Key</span>
            <input
              autoComplete="off"
              type="password"
              value={secretValue}
              onChange={(event) => setSecretValue(event.target.value)}
            />
          </label>
        </div>
        {saveState ? <p className="integration-note">{saveState}</p> : null}
      </section>

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Env 引用兼容</h2>
            <p>需要沿用系统环境变量时，可保存 namespace/key 到 env var 的映射。</p>
          </div>
          <button type="button" onClick={() => void saveSecretRef()}>
            保存引用
          </button>
        </header>
        <div className="settings-inline-form">
          <label>
            <span>Env var</span>
            <input
              value={entry.envVar}
              onChange={(event) => setEntry((previous) => ({ ...previous, envVar: event.target.value }))}
            />
          </label>
        </div>
        {saveState ? <p className="integration-note">{saveState}</p> : null}
      </section>

      <SettingsDataList
        title="HCode secret value status"
        emptyLabel="尚未读取到本机 secret value 状态。"
        items={valueStatuses.map((secret) => ({
          id: `${secret.namespace}:${secret.key}:value`,
          label: secret.secretRef,
          meta: secret.source,
          status: secret.configured ? "configured" : "missing",
        }))}
      />

      {valueStatuses.length ? (
        <section className="settings-field-group">
          <h2>Secret value 操作</h2>
          <div className="settings-data-list">
            {valueStatuses.map((secret) => (
              <article className="settings-data-row" key={`${secret.namespace}:${secret.key}:value-action`}>
                <div>
                  <strong>{secret.secretRef}</strong>
                  <p>{secret.configured ? secret.source : "missing"}</p>
                </div>
                <button type="button" onClick={() => void removeManagedSecret(secret)} disabled={!secret.configured}>
                  清除 Key
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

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
      {(runtime.secrets?.secrets ?? []).length ? (
        <section className="settings-field-group">
          <h2>Secret ref 操作</h2>
          <div className="settings-data-list">
            {(runtime.secrets?.secrets ?? []).map((secret) => (
              <article className="settings-data-row" key={`${secret.namespace}:${secret.key}:action`}>
                <div>
                  <strong>{secret.namespace}.{secret.key}</strong>
                  <p>{secret.envVar}</p>
                </div>
                <button type="button" onClick={() => void removeSecretRef(secret)}>
                  删除
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      <p className="integration-note">
        provider TOML 只保存引用；禁止 api_key、bearer_token、experimental_bearer_token 明文入库。
      </p>
    </div>
  );
}
