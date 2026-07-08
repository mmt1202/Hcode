import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

export function BotSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  return (
    <div className="settings-form-surface">
      <SettingsFieldGroup
        title="Bot 连接"
        fields={[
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
        ]}
        values={{
          "默认 workspace": runtime.selectedThread?.cwd ?? "未选择线程",
          "默认审批模式": String(runtime.config?.config.approval_policy ?? "未从 app-server 返回"),
          "默认模型": runtime.config?.config.model ?? runtime.config?.config.model_provider ?? "未配置",
          "Secret 是否已配置": runtime.providerConfig?.exists ? "provider config exists" : "未读取到 provider config",
          "连接状态": "bot gateway API 未从 app-server 返回",
          "控制服务地址": runtime.connection.url,
          "总开关": "等待 HCode bot 后端 API",
        }}
      />
      <p className="integration-note">
        Bot runtime / gateway 属于后端能力；客户端保留完整配置结构和状态展示，不伪造连接。
      </p>
    </div>
  );
}
