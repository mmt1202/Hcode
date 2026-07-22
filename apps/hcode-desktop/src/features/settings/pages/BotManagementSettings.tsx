import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { botPlatformProfiles, botSecretRef, readinessLabel } from "../../bots/botIntegrationModels";

type BotConnectionDraft = {
  platform: "qq" | "weChat" | "feishu";
  enabled: boolean;
  secretRef: string;
  accountId: string;
  endpoint: string;
};

function stringField(block: string, key: string, fallback = "") {
  return block.match(new RegExp(`^\\s*${key}\\s*=\\s*\"([^\"]*)\"`, "m"))?.[1] ?? fallback;
}

function boolField(block: string, key: string, fallback = false) {
  const value = block.match(new RegExp(`^\\s*${key}\\s*=\\s*(true|false)`, "m"))?.[1];
  return value ? value === "true" : fallback;
}

function connectionBlocks(configToml: string) {
  const matches = [...configToml.matchAll(/^\[\[connections\]\]\s*$/gm)];
  return matches.map((match, index) => {
    const start = match.index ?? 0;
    const end = matches[index + 1]?.index ?? configToml.length;
    const block = configToml.slice(start, end).trim();
    const platform = stringField(block, "platform") as BotConnectionDraft["platform"];
    return { start, end, block, platform };
  }).filter((entry) => ["qq", "weChat", "feishu"].includes(entry.platform));
}

function parseConnections(configToml: string): BotConnectionDraft[] {
  return connectionBlocks(configToml).map(({ block, platform }) => ({
    platform,
    enabled: boolField(block, "enabled"),
    secretRef: stringField(block, "secret_ref", `secret::hcode::bot-${platform.toLowerCase()}`),
    accountId: stringField(block, "account_id"),
    endpoint: stringField(block, "endpoint"),
  }));
}

function renderConnection(connection: BotConnectionDraft) {
  return `[[connections]]\nplatform = "${connection.platform}"\nenabled = ${connection.enabled}\nsecret_ref = "${connection.secretRef.trim()}"\naccount_id = "${connection.accountId.trim()}"\nendpoint = "${connection.endpoint.trim()}"\n`;
}

function upsertConnection(configToml: string, connection: BotConnectionDraft) {
  const existing = connectionBlocks(configToml).find((entry) => entry.platform === connection.platform);
  if (!existing) return `${configToml.trim()}\n\n${renderConnection(connection)}`;
  return `${configToml.slice(0, existing.start)}${renderConnection(connection)}\n${configToml.slice(existing.end)}`.trimEnd() + "\n";
}

function removeConnection(configToml: string, platform: BotConnectionDraft["platform"]) {
  const existing = connectionBlocks(configToml).find((entry) => entry.platform === platform);
  if (!existing) return configToml;
  return `${configToml.slice(0, existing.start)}${configToml.slice(existing.end)}`.trimEnd() + "\n";
}

function patchTopLevelBoolean(configToml: string, key: string, value: boolean) {
  const firstConnection = configToml.search(/^\[\[connections\]\]/m);
  const head = firstConnection === -1 ? configToml : configToml.slice(0, firstConnection);
  const tail = firstConnection === -1 ? "" : configToml.slice(firstConnection);
  const pattern = new RegExp(`^${key}\\s*=\\s*(true|false)`, "m");
  const nextHead = pattern.test(head) ? head.replace(pattern, `${key} = ${value}`) : `${key} = ${value}\n${head}`;
  return `${nextHead.trimEnd()}\n\n${tail.trimStart()}`.trimEnd() + "\n";
}

function validEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "localhost", "::1"].includes(url.hostname));
  } catch {
    return false;
  }
}

const fallbackConfig = `enabled = false
default_model = "hcode:deepseek"
default_approval_mode = "onRequest"
default_workspace = ""
max_steps = 20
debounce_ms = 800
queue_mode = "sequential"
control_service_url = "http://127.0.0.1:43180"
pairing_required = true

[access_control]
allowed_users = []
allowed_groups = []
approvers = []
admins = []
`;

export function BotManagementSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const initial = runtime.botConfig?.configToml || fallbackConfig;
  const [configToml, setConfigToml] = useState(initial);
  const [draft, setDraft] = useState<BotConnectionDraft>({ platform: "feishu", enabled: false, secretRef: "secret::hcode::bot-feishu", accountId: "", endpoint: "http://127.0.0.1:43180/feishu" });
  const [secretValue, setSecretValue] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => { setConfigToml(initial); }, [initial]);
  const connections = useMemo(() => parseConnections(configToml), [configToml]);
  const runtimeConnections = runtime.botStatus?.connections ?? [];

  async function persist(nextToml: string, message: string) {
    setStatus(message);
    const response = await runtime.saveBotConfig(nextToml);
    if (!response.valid) throw new Error(response.issues.map((issue) => issue.message).join("；") || "Bot 配置校验失败");
    setConfigToml(nextToml);
    const refreshed = await runtime.controlBot({ action: "refresh", platform: null });
    setStatus(refreshed.message || `已保存 ${response.connectionCount} 个 Bot 连接`);
  }

  async function saveConnection() {
    if (!validEndpoint(draft.endpoint)) return setStatus("远程 Bot endpoint 必须使用 HTTPS，本机 endpoint 可使用 HTTP");
    if (!draft.secretRef.trim()) return setStatus("Secret Ref 不能为空");
    try { await persist(upsertConnection(configToml, draft), `正在保存 ${draft.platform}...`); } catch (error) { setStatus(error instanceof Error ? error.message : "Bot 连接保存失败"); }
  }

  async function remove(platform: BotConnectionDraft["platform"]) {
    try { await persist(removeConnection(configToml, platform), `正在删除 ${platform}...`); } catch (error) { setStatus(error instanceof Error ? error.message : "Bot 连接删除失败"); }
  }

  async function toggle(connection: BotConnectionDraft) {
    try { await persist(upsertConnection(configToml, { ...connection, enabled: !connection.enabled }), `正在${connection.enabled ? "停用" : "启用"} ${connection.platform}...`); } catch (error) { setStatus(error instanceof Error ? error.message : "Bot 状态保存失败"); }
  }

  async function saveToken() {
    const profile = botPlatformProfiles.find((item) => item.platform === draft.platform);
    if (!profile || !secretValue.trim()) return setStatus("请选择平台并填写 Token");
    try {
      await runtime.saveSecretValue({ namespace: "hcode", key: profile.key, value: secretValue.trim() });
      setSecretValue("");
      const response = await runtime.controlBot({ action: "refresh", platform: draft.platform });
      setStatus(response.message || `${profile.label} Token 已保存`);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Token 保存失败"); }
  }

  async function setMasterEnabled(enabled: boolean) {
    try { await persist(patchTopLevelBoolean(configToml, "enabled", enabled), `正在${enabled ? "启用" : "停用"} Bot Gateway...`); } catch (error) { setStatus(error instanceof Error ? error.message : "Bot 总开关保存失败"); }
  }

  async function setPairing(required: boolean) {
    try { await persist(patchTopLevelBoolean(configToml, "pairing_required", required), "正在更新 Pairing 策略..."); } catch (error) { setStatus(error instanceof Error ? error.message : "Pairing 设置保存失败"); }
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>Bot Gateway</h2><p>总开关、Pairing 和平台连接均写入真实 bots.toml；修改后立即刷新 Runtime。</p></div><div className="settings-button-row"><button type="button" onClick={() => void setMasterEnabled(true)}>启用 Gateway</button><button type="button" onClick={() => void setMasterEnabled(false)}>停用 Gateway</button><button type="button" onClick={() => void runtime.controlBot({ action: "validate", platform: null }).then((value) => setStatus(value.message))}>校验全部</button></div></header>
      <div className="settings-button-row"><button type="button" onClick={() => void setPairing(true)}>要求 Pairing</button><button type="button" onClick={() => void setPairing(false)}>关闭 Pairing</button></div>
      <div className="settings-metric-row"><div><span>Enabled</span><strong>{runtime.botStatus?.enabled ? "yes" : "no"}</strong></div><div><span>Connections</span><strong>{connections.length}</strong></div><div><span>Ready</span><strong>{runtimeConnections.filter((item) => item.readiness === "ready").length}</strong></div><div><span>Issues</span><strong>{runtime.botStatus?.issues.length ?? 0}</strong></div></div>
      {status ? <p className="integration-note">{status}</p> : null}
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>平台连接</h2><p>新增或编辑 QQ、微信、飞书连接。</p></div></header>
      <div className="settings-control-grid">
        <label><span>平台</span><select value={draft.platform} onChange={(event) => { const platform = event.target.value as BotConnectionDraft["platform"]; const profile = botPlatformProfiles.find((item) => item.platform === platform)!; setDraft(connections.find((item) => item.platform === platform) ?? { platform, enabled: false, secretRef: botSecretRef(profile), accountId: "", endpoint: profile.endpoint }); }}><option value="feishu">飞书 / Lark</option><option value="weChat">微信</option><option value="qq">QQ</option></select></label>
        <label><span>Account ID</span><input value={draft.accountId} onChange={(event) => setDraft((current) => ({ ...current, accountId: event.target.value }))} /></label>
        <label className="settings-wide-control"><span>Endpoint</span><input value={draft.endpoint} onChange={(event) => setDraft((current) => ({ ...current, endpoint: event.target.value }))} /></label>
        <label className="settings-wide-control"><span>Secret Ref</span><input value={draft.secretRef} onChange={(event) => setDraft((current) => ({ ...current, secretRef: event.target.value }))} /></label>
        <label className="settings-wide-control"><span>Token</span><input type="password" autoComplete="off" value={secretValue} onChange={(event) => setSecretValue(event.target.value)} /></label>
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))} /><span>保存后启用</span></label></div>
      <div className="settings-button-row"><button type="button" onClick={() => void saveConnection()}>保存连接</button><button type="button" onClick={() => void saveToken()}>保存 Token</button></div>
    </section>

    <section className="settings-field-group"><h2>已配置连接</h2><div className="settings-data-list">{connections.map((connection) => {
      const runtimeRow = runtimeConnections.find((item) => item.platform === connection.platform);
      return <article className="settings-data-row" key={connection.platform}><div><strong>{connection.platform}</strong><p>{connection.endpoint}</p><div className="settings-chip-row"><span>{connection.enabled ? "enabled" : "disabled"}</span><span>{readinessLabel(runtimeRow?.readiness ?? "notReturned")}</span><span>{runtimeRow?.credentialConfigured ? "credential ready" : "credential missing"}</span></div></div><div className="settings-row-actions"><button type="button" onClick={() => setDraft(connection)}>编辑</button><button type="button" onClick={() => void toggle(connection)}>{connection.enabled ? "停用" : "启用"}</button><button type="button" onClick={() => void runtime.controlBot({ action: "validate", platform: connection.platform }).then((value) => setStatus(value.message))}>测试</button><button type="button" onClick={() => void remove(connection.platform)}>删除</button></div></article>;
    })}{!connections.length ? <p className="integration-note">尚未配置平台连接。</p> : null}</div></section>

    <section className="settings-field-group provider-config-editor"><header className="settings-card-header"><div><h2>高级配置</h2><p>保留完整 TOML 编辑入口；保存前由 Runtime 校验。</p></div><button type="button" onClick={() => void persist(configToml, "正在保存高级配置...").catch((error) => setStatus(error instanceof Error ? error.message : "保存失败"))}>保存 TOML</button></header><textarea className="settings-toml-editor" value={configToml} onChange={(event) => setConfigToml(event.target.value)} /></section>
  </div>;
}
