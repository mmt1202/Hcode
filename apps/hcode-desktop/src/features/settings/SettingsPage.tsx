import { settingsDefaultFields } from "./settingsDefaultContent";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { SettingsPageDefinition } from "./settingsTypes";
import { BotSettings } from "./pages/BotSettings";
import { McpSettings } from "./pages/McpSettings";
import { MemoryKnowledgeSettings } from "./pages/MemoryKnowledgeSettings";
import { ModelProviderSettings } from "./pages/ModelProviderSettings";
import { PluginsSettings } from "./pages/PluginsSettings";
import { SecretsSettings } from "./pages/SecretsSettings";
import { SettingsFieldGroup } from "./pages/SettingsFieldGroup";
import { SkillsSettings } from "./pages/SkillsSettings";
import { selectCacheHitPercent } from "../threads/threadSelectors";

export function SettingsPage({
  page,
  runtime,
}: {
  page: SettingsPageDefinition;
  runtime: AppServerRuntimeController;
}) {
  const layerNames = runtime.config?.layers?.map((layer) => layer.name).join(", ") ?? "等待 app-server API";
  const providerLabel = runtime.config?.config.model_provider ?? runtime.selectedThread?.modelProvider ?? "未配置";
  const content = (() => {
    if (page.id === "models") return <ModelProviderSettings runtime={runtime} />;
    if (page.id === "secrets") return <SecretsSettings runtime={runtime} />;
    if (page.id === "memory") return <MemoryKnowledgeSettings runtime={runtime} />;
    if (page.id === "mcp") return <McpSettings runtime={runtime} />;
    if (page.id === "plugins") return <PluginsSettings runtime={runtime} />;
    if (page.id === "skills") return <SkillsSettings runtime={runtime} />;
    if (page.id === "bots") return <BotSettings runtime={runtime} />;
    return (
      <div className="settings-form-surface">
        <SettingsFieldGroup
          title={page.label}
          fields={settingsDefaultFields[page.id]}
          values={{
            "App-server 版本": runtime.connection.userAgent ?? "未连接",
            "当前 branch": runtime.selectedThread?.threadId ?? "未选择线程",
            "客户端版本": "0.0.0",
            "Code 审查视图": runtime.selectedThread?.status ?? "idle",
            "Codex core 版本": runtime.connection.userAgent ?? "未连接",
            "Default Shell": runtime.connection.platformOs ?? "等待 API 返回",
            "HCode 组件版本": providerLabel,
            "PATH 检测": runtime.hcodeSettings?.toolchainSummary ?? runtime.connection.status,
            "Permission profiles": String(runtime.config?.config.approval_policy ?? "未配置"),
            "Source commit": runtime.docsSummary?.sourceCommit ?? runtime.errors["hcodeDocs/index/summary"] ?? "等待 API 返回",
            "工具版本": runtime.hcodeSettings?.toolchainReports.map((report) => `${report.tool}:${report.status}`).join(", ") ?? runtime.connection.userAgent ?? "未连接",
            "用户配置": runtime.connection.codexHome ?? "未连接",
            "工作模式": runtime.config?.config.model ?? providerLabel,
            "默认权限": String(runtime.config?.config.approval_policy ?? "未配置"),
            "当前版本": "0.0.0",
            "本地 clone 路径": runtime.connection.codexHome ?? "未连接",
            "本地环境": runtime.connection.platformOs ?? "未连接",
            "模型与 Provider": providerLabel,
            "上下文窗口": runtime.selectedThread ? `${runtime.selectedThread.usage.contextWindow} tokens` : "等待真实线程",
            "输入 token": runtime.selectedThread ? String(runtime.selectedThread.usage.promptTokens) : "等待真实线程",
            "输出 token": runtime.selectedThread ? String(runtime.selectedThread.usage.completionTokens) : "等待真实线程",
            "缓存命中率": runtime.selectedThread ? `${selectCacheHitPercent(runtime.selectedThread)}%` : "等待真实线程",
            "费用估算": runtime.selectedThread ? `$${runtime.selectedThread.usage.totalCostUsd.toFixed(3)}` : "等待真实线程",
            "费用明细": runtime.selectedThread ? "来自 app-server usage" : "等待 usage 事件",
            "工具调用统计": String(runtime.pendingApprovals.length),
            "统计来源": runtime.selectedThread ? "真实 thread usage" : runtime.connection.status,
            "生效来源": layerNames,
            "索引路径": "knowledge/openharmony-docs-index.json",
            "系统环境": runtime.connection.status,
            "hvigor / hvigorw 路径": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "hvigor")?.detected?.resolvedPath ?? "未检测到",
            "ohpm 路径": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "ohpm")?.detected?.resolvedPath ?? "未检测到",
            "hdc 路径": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "hdc")?.detected?.resolvedPath ?? "未检测到",
            "hilog 路径": runtime.hcodeSettings?.toolchainReports.find((report) => report.tool === "hilog")?.detected?.resolvedPath ?? "未检测到",
            "配置冲突": Object.keys(runtime.errors).length > 0 ? Object.keys(runtime.errors).join(", ") : "无",
            "重新同步": runtime.docsSummary ? "可用" : "索引未就绪",
            "远程环境": runtime.selectedThread?.cwd ?? "未选择线程",
          }}
        />
      </div>
    );
  })();

  return (
    <article className="settings-page">
      <header>
        <h1>{page.label}</h1>
        <p>{page.description}</p>
      </header>
      {content}
    </article>
  );
}
