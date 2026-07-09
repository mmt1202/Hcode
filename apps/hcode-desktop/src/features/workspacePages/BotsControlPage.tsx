import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function BotsControlPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const configured = runtime.botConfig?.exists ?? false;
  const connectionCount = runtime.botConfig?.connectionCount ?? runtime.hcodeSettings?.botConnectionCount ?? 0;

  return (
    <div className="workspace-page bots-page">
      <header className="workspace-page-header">
        <div>
          <h2>Bot / Hooks / 控制</h2>
          <p>QQ、微信、飞书/Lark 的桌面控制视图，配置保存走真实 hcodeBot/config API。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{configured ? "configured" : "not configured"}</span>
          <span className="settings-state-pill">{connectionCount} connections</span>
        </div>
      </header>

      <SettingsDataList
        title="Bot platforms"
        emptyLabel="No bot platforms."
        items={[
          {
            id: "feishu",
            label: "飞书 / Lark",
            meta: "通过 bots.toml token env key / allow list / queue mode 配置。",
            status: configured ? "configurable" : "not configured",
            badges: ["bot", "approval"],
          },
          {
            id: "wechat",
            label: "微信",
            meta: "需要真实 pairing、消息网关和附件落盘 API 后启用。",
            status: configured ? "configurable" : "pending gateway",
            badges: ["bot", "pairing"],
          },
          {
            id: "qq",
            label: "QQ",
            meta: "需要真实控制服务、群/用户 allow list 和审批映射。",
            status: configured ? "configurable" : "pending gateway",
            badges: ["bot", "queue"],
          },
        ]}
      />

      <SettingsDataList
        title="Control integration status"
        emptyLabel="No control integration status."
        items={[
          {
            id: "bot-config",
            label: "Bot config",
            meta: runtime.botConfig?.exists ? "hcodeBot/config/read 已返回配置。" : "尚未配置 bots.toml。",
            status: runtime.botConfig?.valid ? "valid" : "pending",
          },
          {
            id: "hooks",
            label: "Hooks",
            meta: "pre/post tool use hooks 需要正式 hook API 和 trust 状态。",
            status: "pending API",
          },
          {
            id: "browser-computer",
            label: "浏览器与电脑操控",
            meta: "需要明确权限、审计和远程控制 API 后才能暴露可执行操作。",
            status: "pending API",
          },
        ]}
      />
    </div>
  );
}

