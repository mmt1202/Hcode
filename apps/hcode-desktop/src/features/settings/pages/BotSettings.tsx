import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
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

const defaultBotToml = `[bot]
enabled = false
default_model = ""
default_approval_policy = "on-request"
default_workspace = ""
max_steps = 20
debounce_ms = 800
queue_mode = "per-chat"
control_service_url = ""

[connections.feishu]
enabled = false
token_env_key = "HCODE_FEISHU_BOT_TOKEN"
allowed_users = []
allowed_groups = []

[connections.wechat]
enabled = false
token_env_key = "HCODE_WECHAT_BOT_TOKEN"
allowed_users = []
allowed_groups = []

[connections.qq]
enabled = false
token_env_key = "HCODE_QQ_BOT_TOKEN"
allowed_users = []
allowed_groups = []
`;

export function BotSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const initialToml = useMemo(
    () => runtime.botConfig?.configToml || defaultBotToml,
    [runtime.botConfig?.configToml],
  );
  const [configToml, setConfigToml] = useState(initialToml);
  const [saveState, setSaveState] = useState<string | null>(null);

  useEffect(() => {
    setConfigToml(initialToml);
  }, [initialToml]);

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

  return (
    <div className="settings-form-surface">
      <SettingsFieldGroup
        title="Bot 连接"
        fields={botFields}
        values={{
          "默认 workspace": runtime.selectedThread?.cwd ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "未选择线程",
          "默认审批模式": String(runtime.config?.config.approval_policy ?? "等待 app-server API"),
          "默认模型": runtime.config?.config.model ?? runtime.config?.config.model_provider ?? "未配置",
          "Secret 是否已配置": runtime.secrets ? `${runtime.secrets.secrets.length} secret refs` : "等待 hcodeSecrets/read",
          "连接状态": runtime.botConfig?.exists ? `${runtime.botConfig.connectionCount} connections` : "未配置 bots.toml",
          "控制服务地址": runtime.connection.url,
          "总开关": runtime.botConfig?.exists ? (runtime.botConfig.valid ? "配置有效" : "配置有问题") : "未启用",
        }}
      />

      <section className="settings-field-group provider-config-editor">
        <header className="settings-card-header">
          <div>
            <h2>Bot 配置</h2>
            <p>
              通过真实 <code>hcodeBot/config/write</code> 保存。QQ、微信、飞书连接配置使用
              token env key，不在客户端保存明文 token。
            </p>
          </div>
          <button type="button" onClick={() => void saveBotConfig()}>
            保存配置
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

      {runtime.botConfig?.issues.length ? (
        <section className="settings-field-group">
          <h2>Bot validation issues</h2>
          <div className="settings-data-list">
            {runtime.botConfig.issues.map((issue, index) => (
              <article className="settings-data-row" key={`${issue.platform ?? "global"}-${issue.field}-${index}`}>
                <div>
                  <strong>{issue.platform ?? "全局配置"}</strong>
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
