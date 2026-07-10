import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { HcodeSecretValueStatus } from "../../../generated/app-server/v2/HcodeSecretValueStatus";
import {
  botPlatformProfiles,
  botSecretRef,
  findBotSecretStatus,
  readinessLabel,
  secretSourceLabel,
  selectBotPlatformStats,
} from "../../bots/botIntegrationModels";
import { SettingsDataList } from "./SettingsDataList";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

const botFields = [
  "总开关",
  "默认模型",
  "默认审批模式",
  "默认 workspace",
  "最大步骤数",
  "消息 debounce",
  "队列模式",
  "控制服务地址",
  "Pairing 设置",
  "允许用户 / 群 / 审批人 / 管理员",
  "QQ 连接",
  "微信连接",
  "飞书 / Lark 连接",
  "Token env key",
  "Secret 是否已配置",
  "连接状态",
  "安装 / 配对流程",
  "测试连接",
  "诊断连接",
  "会话映射",
];

const defaultBotConfigToml = `enabled = false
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

[[connections]]
platform = "feishu"
enabled = false
secret_ref = "secret::hcode::bot-feishu"
account_id = ""
endpoint = "http://127.0.0.1:43180/feishu"

[[connections]]
platform = "weChat"
enabled = false
secret_ref = "secret::hcode::bot-wechat"
account_id = ""
endpoint = "http://127.0.0.1:43180/wechat"

[[connections]]
platform = "qq"
enabled = false
secret_ref = "secret::hcode::bot-qq"
account_id = ""
endpoint = "http://127.0.0.1:43180/qq"
`;

export function BotSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const initialToml = useMemo(
    () => runtime.botConfig?.configToml || defaultBotConfigToml,
    [runtime.botConfig?.configToml],
  );
  const [configToml, setConfigToml] = useState(initialToml);
  const [saveState, setSaveState] = useState<string | null>(null);
  const [secretKey, setSecretKey] = useState<string>(botPlatformProfiles[0].key);
  const [secretValue, setSecretValue] = useState("");
  const [botSecretStatuses, setBotSecretStatuses] = useState<HcodeSecretValueStatus[]>([]);
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);
  const platformRows = botStats.rows.map(({ connection, profile }) => {
    const secretStatus = findBotSecretStatus(botSecretStatuses, profile);

    return { connection, profile, secretStatus };
  });
  const configuredCredentials = platformRows.filter((row) => row.secretStatus?.configured || row.connection?.credentialConfigured).length;
  const configuredPlatforms = platformRows.filter((row) => row.connection?.configured).length;
  const readyPlatforms = botStats.readyPlatforms;
  const returnedConnections = runtime.botStatus?.connectionCount ?? runtime.botConfig?.connectionCount ?? 0;
  const statusIssueCount = runtime.botStatus?.issues.length ?? runtime.botConfig?.issues.length ?? 0;

  useEffect(() => {
    setConfigToml(initialToml);
  }, [initialToml]);

  useEffect(() => {
    let cancelled = false;
    runtime.readSecretValueStatus({
      secrets: botPlatformProfiles.map((profile) => ({
        key: profile.key,
        namespace: "hcode",
      })),
    }).then((response) => {
      if (!cancelled) {
        setBotSecretStatuses(response.statuses);
      }
    }).catch(() => {
      if (!cancelled) {
        setBotSecretStatuses([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [runtime.readSecretValueStatus, runtime.botStatus?.connections, runtime.botConfig?.exists]);

  async function saveBotConfig() {
    setSaveState("正在保存到 app-server...");
    try {
      const response = await runtime.saveBotConfig(configToml);
      setSaveState(response.valid
        ? `已保存 ${response.connectionCount} 个 Bot 连接配置`
        : `配置未通过校验：${response.issues.length} 个问题`);
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "保存失败");
    }
  }

  async function refreshBotStatus() {
    setSaveState("正在刷新 Bot 状态...");
    try {
      const response = await runtime.controlBot({ action: "refresh", platform: null });
      setSaveState(response.message);
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "刷新失败");
    }
  }

  async function controlBot(action: "refresh" | "validate", platform: string | null = null) {
    setSaveState(`正在${action === "refresh" ? "刷新" : "校验"}${platform ? ` ${platform}` : " Bot"}...`);
    try {
      const response = await runtime.controlBot({ action, platform });
      setSaveState(response.message || (response.accepted ? "Bot control accepted" : "Bot control rejected"));
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "Bot control failed");
    }
  }

  async function saveBotSecret() {
    if (!secretValue.trim()) {
      setSaveState("Bot token 不能为空");
      return;
    }

    const option = botPlatformProfiles.find((item) => item.key === secretKey) ?? botPlatformProfiles[0];
    setSaveState(`正在写入 ${option.label} 本机加密 token...`);
    try {
      await runtime.saveSecretValue({
        key: option.key,
        namespace: "hcode",
        value: secretValue.trim(),
      });
      const status = await runtime.readSecretValueStatus({
        secrets: [{ key: option.key, namespace: "hcode" }],
      });
      setBotSecretStatuses((previous) => [
        ...previous.filter((item) => item.namespace !== "hcode" || item.key !== option.key),
        ...status.statuses,
      ]);
      const response = await runtime.controlBot({ action: "refresh", platform: option.platform });
      setSecretValue("");
      setSaveState(response.message);
    } catch (error) {
      setSaveState(error instanceof Error ? error.message : "保存 Bot token 失败");
    }
  }

  return (
    <div className="settings-form-surface">
      <SettingsFieldGroup
        title="Bot 连接"
        fields={botFields}
        values={{
          "Pairing 设置": runtime.botConfig?.exists ? "见 bots.toml pairing_required" : "未配置",
          "默认 workspace": runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "未选择线程",
          "默认审批模式": String(runtime.config?.config.approval_policy ?? "未返回"),
          "默认模型": runtime.config?.config.model ?? runtime.config?.config.model_provider ?? "未配置",
          "Token env key": botPlatformProfiles.map((profile) => `${profile.label}:${profile.key}`).join(" · "),
          "Secret 是否已配置": `${configuredCredentials}/${botPlatformProfiles.length} credentials`,
          "QQ 连接": readinessLabel(platformRows.find((row) => row.profile.platform === "qq")?.connection?.readiness ?? "notReturned"),
          "微信连接": readinessLabel(platformRows.find((row) => row.profile.platform === "weChat")?.connection?.readiness ?? "notReturned"),
          "飞书 / Lark 连接": readinessLabel(platformRows.find((row) => row.profile.platform === "feishu")?.connection?.readiness ?? "notReturned"),
          "连接状态": runtime.botStatus
            ? `${readyPlatforms}/${botStats.totalPlatforms} ready · ${configuredPlatforms}/${botStats.totalPlatforms} configured`
            : "未读取",
          "控制服务地址": runtime.botStatus?.controlServiceUrl ?? runtime.connection.url,
          "会话映射": runtime.botStatus?.defaultWorkspace ?? runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "未配置 default_workspace",
          "允许用户 / 群 / 审批人 / 管理员": runtime.botConfig?.exists ? "见 bots.toml access_control" : "未配置",
          "安装 / 配对流程": runtime.botStatus?.exists ? "hcodeBot/status/read" : "等待 bots.toml",
          "测试连接": runtime.botStatus ? "按平台 validate" : "未读取状态",
          "诊断连接": statusIssueCount ? `${statusIssueCount} issues` : "无已返回 issue",
          "队列模式": runtime.botConfig?.exists ? "见 bots.toml queue_mode" : "未配置",
          "消息 debounce": runtime.botConfig?.exists ? "见 bots.toml debounce_ms" : "未配置",
          "最大步骤数": runtime.botConfig?.exists ? "见 bots.toml max_steps" : "未配置",
          "总开关": runtime.botStatus?.enabled ? "已启用" : runtime.botConfig?.exists ? "已配置未启用" : "未启用",
        }}
      />

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Bot 控制面</h2>
            <p>
              基于真实 <code>hcodeBot/status/read</code> 和 <code>hcodeBot/control</code>。
              当前后端支持刷新与校验，平台连接由 <code>bots.toml</code> 和本机 secret 状态决定。
            </p>
          </div>
          <div className="settings-button-row">
            <button type="button" onClick={() => void controlBot("refresh")}>刷新全部</button>
            <button type="button" onClick={() => void controlBot("validate")}>校验全部</button>
          </div>
        </header>
        <div className="settings-metric-row">
          <div>
            <span>Platforms</span>
            <strong>{configuredPlatforms}/{botStats.totalPlatforms}</strong>
          </div>
          <div>
            <span>Ready</span>
            <strong>{readyPlatforms}/{botPlatformProfiles.length}</strong>
          </div>
          <div>
            <span>Credentials</span>
            <strong>{configuredCredentials}/{botPlatformProfiles.length}</strong>
          </div>
          <div>
            <span>Issues</span>
            <strong>{statusIssueCount}</strong>
          </div>
          <div>
            <span>Backend rows</span>
            <strong>{returnedConnections}</strong>
          </div>
        </div>
        {saveState ? <p className="integration-note">{saveState}</p> : null}
      </section>

      <section className="settings-field-group">
        <h2>平台连接</h2>
        <div className="settings-data-list">
          {platformRows.map(({ connection, profile, secretStatus }) => (
            <article className="settings-data-row" key={profile.platform}>
              <div>
                <strong>{connection?.label ?? profile.label}</strong>
                <p>{connection?.endpoint ?? profile.endpoint}</p>
                <dl className="settings-data-details">
                  <div><dt>readiness</dt><dd>{readinessLabel(connection?.readiness ?? "notReturned")}</dd></div>
                  <div><dt>secret</dt><dd>{secretStatus?.secretRef ?? botSecretRef(profile)}</dd></div>
                  <div><dt>account</dt><dd>{connection?.accountId ?? "未返回"}</dd></div>
                </dl>
                <div className="settings-chip-row">
                  <span>{connection?.enabled ? "已启用" : "已禁用"}</span>
                  <span>{connection?.configured ? "已配置" : "未配置"}</span>
                  <span>{secretStatus?.configured || connection?.credentialConfigured ? "凭证已配置" : "缺少 Key"}</span>
                  <span>{profile.platform}</span>
                </div>
              </div>
              <div className="settings-row-actions">
                <span className="settings-state-pill">{readinessLabel(connection?.readiness ?? "notReturned")}</span>
                <button type="button" onClick={() => void controlBot("refresh", profile.platform)}>刷新</button>
                <button type="button" onClick={() => void controlBot("validate", profile.platform)}>校验</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="settings-field-group provider-config-editor">
        <header className="settings-card-header">
          <div>
            <h2>Bot 配置</h2>
            <p>
              通过真实 <code>hcodeBot/config/write</code> 保存。QQ、微信、飞书连接配置使用
              <code> secret_ref </code>，不在客户端配置中保存明文 token。
            </p>
          </div>
          <button type="button" onClick={() => void saveBotConfig()}>
            保存配置
          </button>
          <button type="button" onClick={() => void refreshBotStatus()}>
            刷新状态
          </button>
        </header>
        <textarea
          aria-label="HCode Bot TOML"
          className="settings-toml-editor"
          value={configToml}
          onChange={(event) => setConfigToml(event.target.value)}
        />
        {saveState ? <p className="integration-note">{saveState}</p> : null}
      </section>

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Bot Token</h2>
            <p>
              QQ、微信、飞书 token 通过真实 <code>hcodeSecrets/value/write</code> 写入本机加密 secrets；
              bots.toml 只保存 <code>secret_ref</code>。
            </p>
          </div>
          <button type="button" onClick={() => void saveBotSecret()}>
            保存 Token
          </button>
        </header>
        <div className="settings-inline-form">
          <label>
            <span>Platform</span>
            <select value={secretKey} onChange={(event) => setSecretKey(event.target.value)}>
              {botPlatformProfiles.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Token</span>
            <input
              autoComplete="off"
              type="password"
              value={secretValue}
              onChange={(event) => setSecretValue(event.target.value)}
            />
          </label>
        </div>
      </section>

      <SettingsDataList
        title="Bot token status"
        emptyLabel="尚未读取到 QQ、微信或飞书 token 状态。"
        items={platformRows.map(({ connection, profile, secretStatus }) => ({
          id: `${profile.platform}:token`,
          label: `${profile.label} token`,
          meta: secretSourceLabel(secretStatus?.source ?? "notReturned"),
          status: secretStatus?.configured || connection?.credentialConfigured ? "已配置" : "缺失",
          details: [
            `secret_ref: ${secretStatus?.secretRef ?? botSecretRef(profile)}`,
            `connection: ${readinessLabel(connection?.readiness ?? "notReturned")}`,
          ],
          badges: [profile.platform, "hcodeSecrets/value/status"],
        }))}
      />

      <SettingsDataList
        title="Bot validation issues"
        emptyLabel="hcodeBot/config/read 与 hcodeBot/status/read 没有返回 issue。"
        items={(runtime.botStatus?.issues ?? runtime.botConfig?.issues ?? []).map((issue, index) => ({
          id: `${issue.platform ?? "global"}:${issue.field}:${index}`,
          label: issue.platform ?? "全局配置",
          meta: issue.message,
          status: issue.field,
          badges: ["hcodeBot", "diagnostic"],
        }))}
      />
    </div>
  );
}
