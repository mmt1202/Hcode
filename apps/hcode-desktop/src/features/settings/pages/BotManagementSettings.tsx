import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Bot, CheckCircle2, KeyRound, Network, RefreshCw, Save, ShieldCheck, Users } from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { botPlatformProfiles, botSecretRef, readinessLabel } from "../../bots/botIntegrationModels";
import { useT } from "../../i18n/i18n";
import { InlineConfirmButton } from "../components/InlineConfirmButton";
import { useSettingsWorkbench } from "../SettingsWorkbench";
import { useSettingsMutation } from "../useSettingsMutation";
import { botAccessSummary, botConnectionCompletion, isSafeBotEndpoint, type BotAccessControlModel, type BotConnectionModel, type BotPlatformId } from "./botSettingsModel";
import "../settingsBotWorkbench.css";

type BotPlatform = BotPlatformId;
type BotConnectionDraft = BotConnectionModel;
type AccessControlDraft = BotAccessControlModel;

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

function escapeToml(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]/g, " ");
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
  const { advancedMode } = useSettingsWorkbench();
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
  const accessSummary = useMemo(() => botAccessSummary(access), [access]);
  const selectedProfile = botPlatformProfiles.find((item) => item.platform === draft.platform) ?? botPlatformProfiles[0];
  const selectedRuntime = runtimeConnections.find((item) => item.platform === draft.platform);
  const completion = botConnectionCompletion(draft, Boolean(selectedRuntime?.credentialConfigured));
  const masterEnabled = runtime.botStatus?.enabled ?? boolField(configToml, "enabled");
  const pairingRequired = boolField(configToml, "pairing_required", true);
  const readyCount = runtimeConnections.filter((item) => item.readiness === "ready").length;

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
    if (!isSafeBotEndpoint(draft.endpoint)) return mutation.setError("远程 Bot Endpoint 必须使用 HTTPS，本机 Endpoint 可使用 HTTP");
    if (!draft.secretRef.trim()) return mutation.setError("Secret Ref 不能为空");
    await persist(upsertConnection(configToml, draft), `${selectedProfile.label} 连接已保存`);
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

  return <div className="settings-form-surface settings-bot-workbench" data-setting-id="bots.connections" tabIndex={-1}>
    <section className="settings-bot-overview">
      <div><span className="settings-bot-overview-icon"><Bot size={22} /></span><div><h2>机器人与消息渠道</h2><p>连接飞书、微信和 QQ，让任务、审批和通知进入团队消息流。</p></div></div>
      <div className="settings-bot-master-actions"><span className={masterEnabled ? "is-running" : ""}>{masterEnabled ? "Gateway 运行中" : "Gateway 已停止"}</span><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void validate(null)}><RefreshCw size={14} />校验全部</button><button type="button" disabled={mutation.busy} onClick={() => void setMasterEnabled(!masterEnabled)}>{masterEnabled ? "停用 Gateway" : "启用 Gateway"}</button></div>
    </section>

    <section className="settings-bot-metrics">
      <div><span>平台连接</span><strong>{connections.length}</strong></div>
      <div><span>已就绪</span><strong>{readyCount}</strong></div>
      <div><span>待处理问题</span><strong>{runtime.botStatus?.issues.length ?? 0}</strong></div>
      <div><span>Pairing</span><strong>{pairingRequired ? "开启" : "关闭"}</strong></div>
    </section>

    <section className="settings-bot-platforms">
      <header><div><h2>选择平台</h2><p>每个平台独立保存连接信息和本机加密凭据。</p></div><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void setPairing(!pairingRequired)}><ShieldCheck size={14} />{pairingRequired ? "关闭 Pairing" : "启用 Pairing"}</button></header>
      <div className="settings-bot-platform-tabs">{botPlatformProfiles.map((profile) => {
        const connection = connections.find((item) => item.platform === profile.platform);
        const runtimeRow = runtimeConnections.find((item) => item.platform === profile.platform);
        const percent = botConnectionCompletion(connection ?? { platform: profile.platform, enabled: false, accountId: "", endpoint: profile.endpoint, secretRef: botSecretRef(profile) }, Boolean(runtimeRow?.credentialConfigured));
        return <button type="button" key={profile.platform} className={draft.platform === profile.platform ? "is-active" : ""} onClick={() => selectPlatform(profile.platform)}><span className="settings-bot-platform-icon"><Bot size={17} /></span><span><strong>{profile.label}</strong><small>{connection ? readinessLabel(runtimeRow?.readiness ?? "notReturned") : "尚未配置"}</small></span><em>{percent}%</em></button>;
      })}</div>
    </section>

    <section className="settings-bot-onboarding">
      <header><div><small>平台配置</small><h2>{selectedProfile.label}</h2><p>按顺序完成应用身份、回调地址、凭据和连接验证。</p></div><span>{completion}%</span></header>
      <div className="settings-bot-onboarding-layout">
        <ol className="settings-bot-steps">
          <li className={draft.accountId.trim() ? "is-complete" : ""}><span>{draft.accountId.trim() ? <CheckCircle2 size={16} /> : "1"}</span><div><strong>应用身份</strong><p>填写平台的 App ID、Account ID 或机器人账号。</p></div></li>
          <li className={isSafeBotEndpoint(draft.endpoint) ? "is-complete" : ""}><span>{isSafeBotEndpoint(draft.endpoint) ? <CheckCircle2 size={16} /> : "2"}</span><div><strong>事件回调</strong><p>远程地址必须使用 HTTPS，本机网关允许 Loopback HTTP。</p></div></li>
          <li className={selectedRuntime?.credentialConfigured ? "is-complete" : ""}><span>{selectedRuntime?.credentialConfigured ? <CheckCircle2 size={16} /> : "3"}</span><div><strong>安全凭据</strong><p>Token 保存到 HCode Secret，不写入 bots.toml。</p></div></li>
          <li className={selectedRuntime?.readiness === "ready" ? "is-complete" : ""}><span>{selectedRuntime?.readiness === "ready" ? <CheckCircle2 size={16} /> : "4"}</span><div><strong>连接验证</strong><p>验证平台配置、凭据和 Gateway 可达性。</p></div></li>
        </ol>

        <div className="settings-bot-connection-form">
          <label><span>Account ID</span><input value={draft.accountId} onChange={(event) => setDraft((current) => ({ ...current, accountId: event.target.value }))} placeholder="平台应用或机器人标识" /></label>
          <label><span>Endpoint</span><input value={draft.endpoint} onChange={(event) => setDraft((current) => ({ ...current, endpoint: event.target.value }))} /></label>
          <label><span>Secret Ref</span><input value={draft.secretRef} onChange={(event) => setDraft((current) => ({ ...current, secretRef: event.target.value }))} /></label>
          <label><span>Token / Secret</span><input type="password" autoComplete="off" value={secretValue} onChange={(event) => setSecretValue(event.target.value)} placeholder={selectedRuntime?.credentialConfigured ? "已配置，输入新值可替换" : "输入平台凭据"} /></label>
          <label className="settings-bot-enabled"><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))} /><span>保存连接后启用</span></label>
          <div className="settings-button-row"><button type="button" disabled={mutation.busy} onClick={() => void saveConnection()}><Save size={14} />保存连接</button><button type="button" className="settings-secondary-action" disabled={mutation.busy || !secretValue.trim()} onClick={() => void saveToken()}><KeyRound size={14} />保存凭据</button><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void validate(draft.platform)}><Network size={14} />测试连接</button></div>
        </div>
      </div>
      {mutation.error ? <p className="settings-bot-feedback is-error"><AlertTriangle size={15} />{mutation.error}</p> : null}
      {mutation.warning ? <p className="settings-bot-feedback is-warning"><AlertTriangle size={15} />{mutation.warning}</p> : null}
      {mutation.success ? <p className="settings-bot-feedback"><CheckCircle2 size={15} />{mutation.success}</p> : null}
    </section>

    <section className="settings-bot-connections">
      <header><div><h2>已配置连接</h2><p>查看平台状态、启停连接、重新验证或删除配置。</p></div><span>{connections.length} 个</span></header>
      <div>{connections.length ? connections.map((connection) => {
        const runtimeRow = runtimeConnections.find((item) => item.platform === connection.platform);
        const profile = botPlatformProfiles.find((item) => item.platform === connection.platform);
        const issues = runtime.botStatus?.issues.filter((issue) => !issue.platform || issue.platform === connection.platform) ?? [];
        return <article key={connection.platform} className={runtimeRow?.readiness === "ready" ? "is-ready" : ""}><span className="settings-bot-platform-icon"><Bot size={17} /></span><div><strong>{profile?.label ?? connection.platform}</strong><p>{connection.endpoint}</p><span className="settings-bot-tags"><span>{connection.enabled ? "已启用" : "已停用"}</span><span>{readinessLabel(runtimeRow?.readiness ?? "notReturned")}</span><span>{runtimeRow?.credentialConfigured ? "凭据就绪" : "缺少凭据"}</span></span>{issues.length ? <ul>{issues.map((issue) => <li key={`${issue.field}:${issue.message}`}><strong>{issue.field}</strong> {issue.message}</li>)}</ul> : null}</div><div><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => selectPlatform(connection.platform)}>编辑</button><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void toggle(connection)}>{connection.enabled ? "停用" : "启用"}</button><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void validate(connection.platform)}>测试</button><InlineConfirmButton className="settings-danger-button" disabled={mutation.busy} confirmLabel="确认删除" onConfirm={() => remove(connection.platform)}>删除</InlineConfirmButton></div></article>;
      }) : <div className="settings-bot-empty"><Bot size={28} /><strong>尚未配置机器人连接</strong><p>选择平台并完成上方四步向导。</p></div>}</div>
    </section>

    <section className="settings-bot-access" data-setting-id="bots.allowlist" tabIndex={-1}>
      <header><div><h2>访问控制</h2><p>限制哪些用户、群组和审批者可以通过机器人调用 HCode。</p></div><button type="button" disabled={mutation.busy} onClick={() => void saveAccessControl()}><Users size={14} />保存访问控制</button></header>
      <div className="settings-bot-access-summary"><span>用户 <strong>{accessSummary.users}</strong></span><span>群组 <strong>{accessSummary.groups}</strong></span><span>审批者 <strong>{accessSummary.approvers}</strong></span><span>管理员 <strong>{accessSummary.admins}</strong></span></div>
      <div className="settings-bot-access-grid"><label><span>允许的用户</span><textarea value={access.allowedUsers} onChange={(event) => setAccess((current) => ({ ...current, allowedUsers: event.target.value }))} placeholder="每行一个用户 ID" /></label><label><span>允许的群组</span><textarea value={access.allowedGroups} onChange={(event) => setAccess((current) => ({ ...current, allowedGroups: event.target.value }))} placeholder="每行一个群组 ID" /></label><label><span>审批者</span><textarea value={access.approvers} onChange={(event) => setAccess((current) => ({ ...current, approvers: event.target.value }))} placeholder="可以处理审批的身份" /></label><label><span>管理员</span><textarea value={access.admins} onChange={(event) => setAccess((current) => ({ ...current, admins: event.target.value }))} placeholder="可以管理机器人配置的身份" /></label></div>
    </section>

    <section className="settings-bot-diagnostics">
      <header><div><h2>运行诊断</h2><p>状态来自 hcodeBot/status/read，测试动作来自 hcodeBot/control。</p></div><button type="button" className="settings-secondary-action" disabled={mutation.busy} onClick={() => void validate(null)}><RefreshCw size={14} />刷新诊断</button></header>
      <div>{runtimeConnections.length ? runtimeConnections.map((connection) => <article key={connection.platform}><span className={connection.readiness === "ready" ? "is-ready" : ""}><Network size={16} /></span><div><strong>{connection.label}</strong><p>{connection.endpoint ?? "未返回 Endpoint"}</p></div><em>{readinessLabel(connection.readiness)}</em></article>) : <div className="settings-bot-empty"><Network size={28} /><strong>Runtime 尚未返回连接状态</strong><p>启用 Gateway 或刷新 Runtime 后再试。</p></div>}</div>
    </section>

    {advancedMode ? <section className="settings-bot-advanced"><header><div><h2>高级 TOML</h2><p>仅高级模式显示。保存前仍由 Runtime 校验，不会绕过安全规则。</p></div><button type="button" disabled={mutation.busy} onClick={() => void persist(configToml, "高级 Bot 配置已保存")}><Save size={14} />保存 TOML</button></header><textarea value={configToml} onChange={(event) => setConfigToml(event.target.value)} /></section> : null}
  </div>;
}
