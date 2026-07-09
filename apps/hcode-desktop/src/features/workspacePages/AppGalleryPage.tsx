import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function AppGalleryPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const tools = runtime.hcodeSettings?.toolchainReports ?? [];

  return (
    <div className="workspace-page appgallery-page">
      <header className="workspace-page-header">
        <div>
          <h2>AppGallery 上架检查</h2>
          <p>manifest、权限、资源、签名、隐私、WebView 和视频风险入口；检查结果必须来自真实后端能力。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{thread?.cwd ?? "no workspace"}</span>
        </div>
      </header>

      <SettingsDataList
        title="Available local signals"
        emptyLabel="当前没有可用的上架检查信号。"
        items={[
          {
            id: "workspace",
            label: "Workspace",
            meta: thread?.cwd ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "未选择真实线程。",
            status: thread ? "selected" : "waiting",
            badges: ["project"],
          },
          ...tools.map((tool) => ({
            id: tool.tool,
            label: tool.tool,
            meta: (tool.detected?.resolvedPath ?? tool.candidateCommands.join(", ")) || "no candidate",
            status: tool.status,
            badges: ["toolchain"],
          })),
        ]}
      />

      <SettingsDataList
        title="AppGallery check status"
        emptyLabel="当前没有 AppGallery 检查状态。"
        items={[
          {
            id: "manifest",
            label: "Manifest / permission / version",
            meta: "需要读取真实 app.json5 / module.json5 和权限清单后展示。",
            status: "待接入 API",
          },
          {
            id: "signing-privacy",
            label: "签名 / 隐私 / API 风险",
            meta: "签名、隐私声明和平台 API 风险需要专用检查器。",
            status: "待接入 API",
          },
          {
            id: "media-webview",
            label: "WebView / 视频风险",
            meta: "与视频和 WebView 页面共享真实诊断结果，不使用静态假报告。",
            status: "待接入 API",
          },
        ]}
      />
    </div>
  );
}
