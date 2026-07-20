import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { HcodeSecretValueStatus } from "../../generated/app-server/v2/HcodeSecretValueStatus";
import type { BotGatewayHealthResponse, BotGatewaySession } from "../bots/botGatewayTypes";
import {
  botPlatformProfiles,
  botSecretRef,
  findBotSecretStatus,
  readinessLabel,
  secretSourceLabel,
  selectBotPlatformStats,
} from "../bots/botIntegrationModels";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function BotsControlPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const configured = runtime.botConfig?.exists ?? false;
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);
  const platformRows = botStats.rows;
  const configuredCredentials = botStats.configuredCredentials;
  const readyPlatforms = botStats.readyPlatforms;
  const configuredPlatforms = platformRows.filter((row) => row.connection?.configured).length;
  const returnedConnections = runtime.botStatus?.connectionCount ?? runtime.botConfig?.connectionCount ?? runtime.hcodeSettings?.botConnectionCount ?? 0;
  const issues = runtime.botStatus?.issues ?? runtime.botConfig?.issues ?? [];
  const [controlState, setControlState] = useState<string | null>(null);
  const [secretKey, setSecretKey] = useState<string>(botPlatformProfiles[0].key);
  const [secretValue, setSecretValue] = useState("");
  const [secretStatuses, setSecretStatuses] = useState<HcodeSecretValueStatus[]>([]);
  const [gatewayHealth, setGatewayHealth] = useState<BotGatewayHealthResponse | null>(null);
  const [gatewaySessions, setGatewaySessions] = useState<BotGatewaySession[]>([]);

  useEffect(() => {
    let cancelled = false;
    runtime.readSecretValueStatus({
      secrets: botPlatformProfiles.map((profile) => ({ key: profile.key, namespace: "hcode" })),
    }).then((response) => {
      if (!cancelled) {
        setSecretStatuses(response.statuses);
      }
    }).catch(() => {
      if (!cancelled) {
        setSecretStatuses([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [runtime.readSecretValueStatus, runtime.botStatus?.connections, runtime.botConfig?.exists]);

  useEffect(() => {
    const readSessions = () => {
      void window.hcodeDesktop?.botSessionList().then(setGatewaySessions).catch(() => setGatewaySessions([]));
    };
    readSessions();
    window.addEventListener("hcode:botSessionsChanged", readSessions);
    return () => window.removeEventListener("hcode:botSessionsChanged", readSessions);
  }, [runtime.botStatus?.controlServiceUrl]);

  async function testGateway() {
    const url = runtime.botStatus?.controlServiceUrl?.trim();
    if (!url || !window.hcodeDesktop) {
      setControlState("未配置桌面 Bot 控制服务");
      return;
    }
    setControlState("正在连接 Bot 网关...");
    try {
      const health = await window.hcodeDesktop.botGatewayHealth(url);
      setGatewayHealth(health);
      setControlState(health.connected ? "Bot 网关已连接" : "Bot 网关未就绪");
    } catch (error) {
      setGatewayHealth(null);
      setControlState(error instanceof Error ? error.message : "Bot 网关连接失败");
    }
  }

  async function controlBot(action: "refresh" | "validate", platform: string | null = null) {
    setControlState(`${action}${platform ? ` · ${platform}` : ""}...`);
    try {
      const response = await runtime.controlBot({ action, platform });
      setControlState(response.message || (response.accepted ? "Bot control accepted" : "Bot control rejected"));
    } catch (error) {
      setControlState(error instanceof Error ? error.message : "Bot control failed");
    }
  }

  async function saveBotSecret() {
    const profile = botPlatformProfiles.find((item) => item.key === secretKey) ?? botPlatformProfiles[0];
    if (!secretValue.trim()) {
      setControlState(`${profile.label} token 不能为空`);
      return;
    }

    setControlState(`正在保存 ${profile.label} token...`);
    try {
      await runtime.saveSecretValue({
        key: profile.key,
        namespace: "hcode",
        value: secretValue.trim(),
      });
      const status = await runtime.readSecretValueStatus({
        secrets: [{ key: profile.key, namespace: "hcode" }],
      });
      setSecretStatuses((previous) => [
        ...previous.filter((entry) => entry.namespace !== "hcode" || entry.key !== profile.key),
        ...status.statuses,
      ]);
      const response = await runtime.controlBot({ action: "refresh", platform: profile.platform });
      setSecretValue("");
      setControlState(response.message || `${profile.label} token 已保存`);
    } catch (error) {
      setControlState(error instanceof Error ? error.message : "保存 Bot token 失败");
    }
  }

  return (
    <div className="workspace-page bots-page">
      <header className="workspace-page-header">
        <div>
          <h2>Bot / Hooks / 控制</h2>
          <p>QQ、微信、飞书/Lark 的桌面控制视图，配置保存走真实 hcodeBot/config API。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{configured ? "已配置" : "未配置"}</span>
          <span className="settings-state-pill">{configuredPlatforms}/{botStats.totalPlatforms} 已配置</span>
          <span className="settings-state-pill">{readyPlatforms}/{botPlatformProfiles.length} 已就绪</span>
          {controlState ? <span className="settings-state-pill">{controlState}</span> : null}
          <button type="button" onClick={() => void controlBot("refresh")}>刷新</button>
          <button type="button" onClick={() => void controlBot("validate")}>校验</button>
          <button type="button" onClick={() => void testGateway()}>测试网关</button>
        </div>
      </header>

      <section className="workspace-metric-grid">
        <div>
          <span>Connections</span>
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
          <strong>{issues.length}</strong>
        </div>
        <div>
          <span>Backend rows</span>
          <strong>{returnedConnections}</strong>
        </div>
      </section>

      <section className="settings-field-group">
        <h2>Bot platforms</h2>
        <div className="settings-data-list">
          {platformRows.map(({ connection, profile }) => {
            const secretStatus = findBotSecretStatus(secretStatuses, profile);

            return (
              <article className="settings-data-row" key={profile.platform}>
                <div>
                  <strong>{connection?.label ?? profile.label}</strong>
                  <p>{connection?.endpoint ?? profile.endpoint}</p>
                  <dl className="settings-data-details">
                    <div><dt>readiness</dt><dd>{readinessLabel(connection?.readiness ?? "notReturned")}</dd></div>
                    <div><dt>secret</dt><dd>{secretStatus?.secretRef ?? botSecretRef(profile)}</dd></div>
                    <div><dt>source</dt><dd>{secretSourceLabel(secretStatus?.source ?? "notReturned")}</dd></div>
                    <div><dt>account</dt><dd>{connection?.accountId ?? "未返回"}</dd></div>
                  </dl>
                  <div className="settings-chip-row">
                    <span>{connection?.enabled ? "已启用" : "已禁用"}</span>
                    <span>{secretStatus?.configured || connection?.credentialConfigured ? "凭证已配置" : "缺少 Key"}</span>
                    <span>{connection?.configured ? "已配置" : "未配置"}</span>
                    <span>{profile.platform}</span>
                  </div>
                </div>
                <div className="settings-row-actions">
                  <span className="settings-state-pill">{readinessLabel(connection?.readiness ?? "notReturned")}</span>
                  <button type="button" onClick={() => void controlBot("refresh", profile.platform)}>刷新</button>
                  <button type="button" onClick={() => void controlBot("validate", profile.platform)}>校验</button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>平台 Token</h2>
            <p>通过真实 <code>hcodeSecrets/value/write</code> 写入本机加密 secrets，保存后刷新对应平台连接。</p>
          </div>
          <button type="button" onClick={() => void saveBotSecret()}>保存 Token</button>
        </header>
        <div className="settings-inline-form">
          <label>
            <span>Platform</span>
            <select value={secretKey} onChange={(event) => setSecretKey(event.target.value)}>
              {botPlatformProfiles.map((profile) => (
                <option key={profile.key} value={profile.key}>{profile.label}</option>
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
        title="Control integration status"
        emptyLabel="尚未返回 Bot 控制集成状态。"
        items={[
          {
            id: "bot-config",
            label: "Bot config",
            meta: runtime.botConfig?.exists ? "hcodeBot/config/read 已返回配置。" : "尚未配置 bots.toml。",
            status: runtime.botConfig?.valid ? "有效" : "未配置",
          },
          {
            id: "bot-status",
            label: "Bot readiness",
            meta: runtime.botStatus ? `${readyPlatforms}/${botPlatformProfiles.length} 已就绪 · ${configuredCredentials}/${botPlatformProfiles.length} 凭证` : "尚未读取 hcodeBot/status/read。",
            status: runtime.botStatus?.valid ? "有效" : "未配置",
          },
          {
            id: "control-service",
            label: "Control service",
            meta: gatewayHealth
              ? `${runtime.botStatus?.controlServiceUrl} · v${gatewayHealth.gatewayVersion ?? "unknown"} · ${gatewayHealth.platforms.join(" / ") || "无平台"}`
              : runtime.botStatus?.controlServiceUrl ?? "未配置 control_service_url。",
            status: gatewayHealth?.connected ? "已连接" : runtime.botStatus?.enabled ? "待检测" : "已禁用",
          },
        ]}
      />

      <SettingsDataList
        title="会话映射"
        emptyLabel="尚未有 QQ、微信或飞书消息映射到 Codex 任务。"
        items={gatewaySessions.map((session) => ({
          id: `${session.platform}:${session.conversationId}`,
          label: session.conversationId,
          meta: `task ${session.threadId}`,
          status: session.activeTurnId ? "处理中" : "已映射",
          details: [
            `last message: ${session.lastMessageId ?? "--"}`,
            `updated: ${new Date(session.updatedAt).toLocaleString()}`,
          ],
          badges: [session.platform, "Codex task"],
        }))}
      />

      <SettingsDataList
        title="Bot token status"
        emptyLabel="尚未读取到 QQ、微信或飞书 token 状态。"
        items={botPlatformProfiles.map((profile) => {
          const secretStatus = findBotSecretStatus(secretStatuses, profile);
          const connection = platformRows.find((row) => row.profile.platform === profile.platform)?.connection;

          return {
            id: `${profile.platform}:token`,
            label: `${profile.label} token`,
            meta: secretSourceLabel(secretStatus?.source ?? "notReturned"),
            status: secretStatus?.configured || connection?.credentialConfigured ? "已配置" : "缺失",
            details: [
              `secret_ref: ${secretStatus?.secretRef ?? botSecretRef(profile)}`,
              `connection: ${readinessLabel(connection?.readiness ?? "notReturned")}`,
            ],
            badges: [profile.platform, "hcodeSecrets/value/status"],
          };
        })}
      />

      <SettingsDataList
        title="Bot issues"
        emptyLabel="hcodeBot/status/read 未返回 issue。"
        items={issues.map((issue, index) => ({
          id: `${issue.platform ?? "global"}:${issue.field}:${index}`,
          label: issue.platform ?? "global",
          meta: issue.message,
          status: issue.field,
          badges: ["bot", "config"],
        }))}
      />
    </div>
  );
}
