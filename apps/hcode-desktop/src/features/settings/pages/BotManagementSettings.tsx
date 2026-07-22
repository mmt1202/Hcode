import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { HCodeSelect, type HCodeSelectOption } from "../../../ui/select";
import { botPlatformProfiles, botSecretRef, readinessLabel } from "../../bots/botIntegrationModels";
import { useT } from "../../i18n/i18n";
import { InlineConfirmButton } from "../components/InlineConfirmButton";
import { useSettingsMutation } from "../useSettingsMutation";

type BotPlatform = "qq" | "weChat" | "feishu";

type BotConnectionDraft = {
  platform: BotPlatform;
  enabled: boolean;
  secretRef: string;
  accountId: string;
  endpoint: string;
};

type AccessControlDraft = {
  allowedUsers: string;
  allowedGroups: string;
  approvers: string;
  admins: string;
};

const platformOptions: HCodeSelectOption<BotPlatform>[] = [
  { value: "feishu", label: "飞书 / Lark", description: "企业应用机器人与事件回调", badge: "推荐" },
  { value: "weChat", label: "微信", description: "微信机器人或本地网关连接" },
  { value: "qq", label: "QQ", description: "QQ Bot 与群聊连接" },
];

function stringField(block: string, key: string, fallback = "") {
  return block.match(new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"`, "m"))?.[1] ?? fallback;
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
    const platform = stringField(block, "platform") as BotPlatform;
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
  return `[[connections]]\nplatform = "${escapeToml(connection.platform)}"\nenabled = ${connection.enabled}\nsecret_ref = "${escapeToml(connection.secretRef.trim())}"\naccount_id = "${escapeToml(connection.accountId.trim())}"\nendpoint = "${escapeToml(connection.endpoint.trim())}"\n`;
}

function upsertConnection(configToml: string, connection: BotConnectionDraft) {
  const existing = connectionBlocks(configToml).find((entry) => entry.platform === connection.platform);
  if (!existing) return `${configToml.trim()}\n\n${renderConnection(connection)}`;
  return `${configToml.slice(0, existing.start)}${renderConnection(connection)}\n${configToml.slice(existing.end)}`.trimEnd() + "\n";
}

function removeConnection(configToml: string, platform: BotPlatform) {
  const existing = connectionBlocks(configToml).find((entry) => entry.platform === platform);
  if (!existing) return configToml;
  return `${configToml.slice(0, existing.start)}${configToml.slice(existing.end)}`.trimEnd() + "\n";
}

function patchTopLevelBoolean(configToml: string, key: string, value: boolean) {
  const firstSection = configToml.search(/^\[/m);
  const head = firstSection === -1 ? configToml : configToml.slice(0, firstSection);
  const tail = firstSection === -1 ? "" : configToml.slice(firstSection);
  const pattern = new RegExp(`^${key}\\s*=\\s*(true|false)`, "m");
  const nextHead = pattern.test(head) ? head.replace(pattern, `${key} = ${value}`) : `${key} = ${value}\n${head}`;
  return `${nextHead.trimEnd()}\n\n${tail.trimStart()}`.trimEnd() + "\n";
}

function parseTomlStringArray(block: string, key: string): string[] {
  const raw = block.match(new RegExp(`^\\s*${key}\\s*=\\s*\\[([^\\]]*)\\]`, "m"))?.[1] ?? "";
  return [...raw.matchAll(/"((?:\\.|[^"])*)"/g)].map((match) => match[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\")).filter(Boolean);
}

function accessSection(configToml: string) {
  const match = /^\[access_control\]\s*$/m.exec(configToml);
  if (!match || match.index == null) return { start: -1, end: -1, block: "" };
  const start = match.index;
  const next = configToml.slice(start + match[0].length).search(/^\[/m);
  const end = next === -1 ? configToml.length : start + match[0].length + next;
  return { start, end, block: configToml.slice(start, end) };
}

function parseAccessControl(configToml: string): AccessControlDraft {
  const block = accessSection(configToml).block;
  return {
    allowedUsers: parseTomlStringArray(block, "allowed_users").join("\n"),
    allowedGroups: parseTomlStringArray(block, "allowed_groups").join("\n"),
    approvers: parseTomlStringArray(block, "approvers").join("\n"),
    admins: parseTomlStringArray(block, "admins").join("\n"),
  };
}

function renderTomlArray(value: string) {
  return `[${value.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean).map((item) => `"${escapeToml(item)}"`).join(", ")}]`;
}

function patchAccessControl(configToml: string, access: AccessControlDraft) {
  const rendered = `[access_control]\nallowed_users = ${renderTomlArray(access.allowedUsers)}\nallowed_groups = ${renderTomlArray(access.allowedGroups)}\napprovers = ${renderTomlArray(access.approvers)}\nadmins = ${renderTomlArray(access.admins)}\n`;
  const section = accessSection(configToml);
  if (section.start === -1) return `${configToml.trim()}\n\n${rendered}`;
  return `${configToml.slice(0, section.start)}${rendered}\n${configToml.slice(section.end)}`.trimEnd() + "\n";
}

function escapeToml(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]/g, " ");
}

function validEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname));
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
  const t = useT();
  const initial = runtime.botConfig?.configToml || fallbackConfig;
  const [configToml, setConfigToml] = useState(initial);
  const [draft, setDraft] = useState<BotConnectionDraft>({ platform: "feishu", enabled: false, secretRef: "secret::hcode::bot-feishu", accountId: "", endpoint: "http://127.0.0.1:43180/feishu" });
  const [secretValue, setSecretValue] = useState("");
  const [access, setAccess] = useState<AccessControlDraft>(() => parseAccessControl(initial));
  const mutation = useSettingsMutation({ reload: runtime.refreshCapabilityState });

  useEffect(() => {
    setConfigToml(initial);
    setAccess(parseAccessControl(initial));
  }, [initial]);

  const connections = useMemo(() => parseConnections(configToml), [configToml]);
  const runtimeConnections = runtime.botStatus?.connections ?? [];

  async function persist(nextToml: string, success: string) {
    const result = await mutation.mutate(async () => {
      const response = await runtime.saveBotConfig(nextToml);
      if (!response.valid) throw new Error(response.issues.map((issue) => issue.message).join("；") || "Bot 配置校验失败");
      setConfigToml(nextToml);
      const refreshed = await runtime.controlBot({ action: "refresh", platform: null });
      return { response, refreshed };
    }, { success: ({ response, refreshed }) => refreshed.message || success || `已保存 ${response.connectionCount} 个 Bot 连接` });
    return result !== null;
  }

  async function saveConnection() {
    mutation.clearFeedback();
    if (!validEndpoint(draft.endpoint)) return mutation.setError("远程 Bot endpoint 必须使用 HTTPS，本机 endpoint 可使用 HTTP");
    if (!draft.secretRef.trim()) return mutation.setError("Secret Ref 不能为空");
    await persist(upsertConnection(configToml, draft), `${draft.platform} 连接已保存`);
  }

  async function remove(platform: BotPlatform) {
    await persist(removeConnection(configToml, platform), `${platform} 连接已删除`);
  }

  async function toggle(connection: BotConnectionDraft) {
    await persist(upsertConnection(configToml, { ...connection, enabled: !connection.enabled }), `${connection.platform} 已${connection.enabled ? "停用" : "启用"}`);
  }

  async function saveToken() {
    const profile = botPlatformProfiles.find((item) => item.platform === draft.platform);
    if (!profile || !secretValue.trim()) return mutation.setError("请选择平台并填写 Token");
    await mutation.mutate(async () => {
      await runtime.saveSecretValue({ namespace: "hcode", key: profile.key, value: secretValue.trim() });
      setSecretValue("");
      return runtime.controlBot({ action: "refresh", platform: draft.platform });
    }, { success: (response) => response.message || `${profile.label} Token 已保存` });
  }

  async function saveAccessControl() {
    await persist(patchAccessControl(configToml, access), "访问控制已保存");
  }

  async function setMasterEnabled(enabled: boolean) {
    await persist(patchTopLevelBoolean(configToml, "enabled", enabled), `Bot Gateway 已${enabled ? "启用" : "停用"}`);
  }

  async function setPairing(required: boolean) {
    await persist(patchTopLevelBoolean(configToml, "pairing_required", required), `Pairing 已${required ? "启用" : "关闭"}`);
  }

  async function validate(platform: BotPlatform | null) {
    await mutation.mutate(() => runtime.controlBot({ action: "validate", platform }), { success: (response) => response.message, reload: false });
  }

  function selectPlatform(platform: BotPlatform) {
    const profile = botPlatformProfiles.find((item) => item.platform === platform);
    if (!profile) return;
    setDraft(connections.find((item) => item.platform === platform) ?? { platform, enabled: false, secretRef: botSecretRef(profile), accountId: "", endpoint: profile.endpoint });
    setSecretValue("");
    mutation.clearFeedback();
  }

  return <div className="settings-form-surface">
    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.bot.title")}</h2><p>Gateway、Pairing、访问控制和平台连接写入真实 bots.toml；修改后重新读取 Runtime 状态。</p></div><div className="settings-button-row"><button type="button" disabled={mutation.busy} onClick={() => void setMasterEnabled(true)}>启用 Gateway</button><button type="button" disabled={mutation.busy} onClick={() => void setMasterEnabled(false)}>停用 Gateway</button><button type="button" disabled={mutation.busy} onClick={() => void validate(null)}>校验全部</button></div></header>
      <div className="settings-button-row"><button type="button" disabled={mutation.busy} onClick={() => void setPairing(true)}>要求 Pairing</button><button type="button" disabled={mutation.busy} onClick={() => void setPairing(false)}>关闭 Pairing</button></div>
      <div className="settings-metric-row"><div><span>Enabled</span><strong>{runtime.botStatus?.enabled ? "yes" : "no"}</strong></div><div><span>Connections</span><strong>{connections.length}</strong></div><div><span>Ready</span><strong>{runtimeConnections.filter((item) => item.readiness === "ready").length}</strong></div><div><span>Issues</span><strong>{runtime.botStatus?.issues.length ?? 0}</strong></div></div>
      {mutation.error ? <p className="settings-error-note">{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-warning-note">{mutation.warning}</p> : null}
      {mutation.success ? <p className="integration-note">{mutation.success}</p> : null}
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>平台连接</h2><p>Token 只保存在临时输入状态；提交后写入本机 Secret，不写进 TOML。</p></div></header>
      <div className="settings-control-grid">
        <div className="settings-control-field"><span>平台</span><HCodeSelect ariaLabel="Bot 平台" value={draft.platform} options={platformOptions} onChange={selectPlatform} /></div>
        <label><span>Account ID</span><input value={draft.accountId} onChange={(event) => setDraft((current) => ({ ...current, accountId: event.target.value }))} /></label>
        <label className="settings-wide-control"><span>Endpoint</span><input value={draft.endpoint} onChange={(event) => setDraft((current) => ({ ...current, endpoint: event.target.value }))} /></label>
        <label className="settings-wide-control"><span>Secret Ref</span><input value={draft.secretRef} onChange={(event) => setDraft((current) => ({ ...current, secretRef: event.target.value }))} /></label>
        <label className="settings-wide-control"><span>Token</span><input type="password" autoComplete="off" value={secretValue} onChange={(event) => setSecretValue(event.target.value)} /></label>
      </div>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))} /><span>保存后启用</span></label></div>
      <div className="settings-button-row"><button type="button" disabled={mutation.busy} onClick={() => void saveConnection()}>保存连接</button><button type="button" disabled={mutation.busy || !secretValue.trim()} onClick={() => void saveToken()}>保存 Token</button></div>
    </section>

    <section className="settings-field-group">
      <header className="settings-card-header"><div><h2>{t("settings.bot.allowlist")}</h2><p>每行一个用户、群组或审批身份；保存到 bots.toml 的 access_control。</p></div><button type="button" disabled={mutation.busy} onClick={() => void saveAccessControl()}>{t("common.save")}</button></header>
      <div className="settings-control-grid">
        <label><span>Allowed users</span><textarea value={access.allowedUsers} onChange={(event) => setAccess((current) => ({ ...current, allowedUsers: event.target.value }))} /></label>
        <label><span>Allowed groups</span><textarea value={access.allowedGroups} onChange={(event) => setAccess((current) => ({ ...current, allowedGroups: event.target.value }))} /></label>
        <label><span>Approvers</span><textarea value={access.approvers} onChange={(event) => setAccess((current) => ({ ...current, approvers: event.target.value }))} /></label>
        <label><span>Admins</span><textarea value={access.admins} onChange={(event) => setAccess((current) => ({ ...current, admins: event.target.value }))} /></label>
      </div>
    </section>

    <section className="settings-field-group"><h2>已配置连接</h2><div className="settings-data-list">{connections.map((connection) => {
      const runtimeRow = runtimeConnections.find((item) => item.platform === connection.platform);
      const issues = runtime.botStatus?.issues.filter((issue) => !issue.platform || issue.platform === connection.platform) ?? [];
      return <article className="settings-data-row" key={connection.platform}><div><strong>{runtimeRow?.label ?? connection.platform}</strong><p>{connection.endpoint}</p><div className="settings-chip-row"><span>{connection.enabled ? "enabled" : "disabled"}</span><span>{readinessLabel(runtimeRow?.readiness ?? "notReturned")}</span><span>{runtimeRow?.credentialConfigured ? "credential ready" : "credential missing"}</span></div>{issues.length ? <ul className="settings-issue-list">{issues.map((issue) => <li key={`${issue.field}:${issue.message}`}><strong>{issue.field}</strong> {issue.message}</li>)}</ul> : null}</div><div className="settings-row-actions"><button type="button" disabled={mutation.busy} onClick={() => selectPlatform(connection.platform)}>{t("common.edit")}</button><button type="button" disabled={mutation.busy} onClick={() => void toggle(connection)}>{connection.enabled ? t("common.disable") : t("common.enable")}</button><button type="button" disabled={mutation.busy} onClick={() => void validate(connection.platform)}>{t("common.test")}</button><InlineConfirmButton className="settings-danger-button" disabled={mutation.busy} confirmLabel="确认删除" onConfirm={() => remove(connection.platform)}>{t("common.delete")}</InlineConfirmButton></div></article>;
    })}{!connections.length ? <p className="integration-note">尚未配置平台连接。</p> : null}</div></section>

    <section className="settings-field-group"><header className="settings-card-header"><div><h2>{t("settings.bot.diagnostics")}</h2><p>状态来自 hcodeBot/status/read，验证动作来自 hcodeBot/control。</p></div><button type="button" disabled={mutation.busy} onClick={() => void validate(null)}>{t("common.refresh")}</button></header><div className="settings-data-list">{runtimeConnections.map((connection) => <article className="settings-data-row" key={connection.platform}><div><strong>{connection.label}</strong><p>{connection.endpoint ?? "未返回 endpoint"}</p><div className="settings-chip-row"><span>{connection.readiness}</span><span>{connection.configured ? "configured" : "not configured"}</span><span>{connection.credentialConfigured ? "credential ready" : "credential missing"}</span></div></div></article>)}</div></section>

    <section className="settings-field-group provider-config-editor"><header className="settings-card-header"><div><h2>高级配置</h2><p>保留完整 TOML 编辑入口；保存前由 Runtime 校验。</p></div><button type="button" disabled={mutation.busy} onClick={() => void persist(configToml, "高级 Bot 配置已保存")}>保存 TOML</button></header><textarea className="settings-toml-editor" value={configToml} onChange={(event) => setConfigToml(event.target.value)} /></section>
  </div>;
}
