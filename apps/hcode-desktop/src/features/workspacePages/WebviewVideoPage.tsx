import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function WebviewVideoPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const skills = (runtime.skills?.data ?? [])
    .flatMap((entry) => entry.skills.map((skill) => ({ cwd: entry.cwd, skill })))
    .filter(({ skill }) => {
      const searchable = `${skill.name} ${skill.path} ${skill.description}`.toLowerCase();
      return searchable.includes("webview") || searchable.includes("video") || searchable.includes("performance");
    });

  return (
    <div className="workspace-page webview-video-page">
      <header className="workspace-page-header">
        <div>
          <h2>视频与 WebView</h2>
          <p>视频性能、WebView 注入、生命周期、权限、网络证书和 hilog 诊断入口，优先展示真实 Skill 与工具状态。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{skills.length} 个相关 Skill</span>
        </div>
      </header>

      <SettingsDataList
        title="Related skills"
        emptyLabel={runtime.errors["skills/list"] ?? "app-server 当前没有返回 WebView / Video 相关 skill。"}
        items={skills.map(({ cwd, skill }) => ({
          id: `${cwd}:${skill.path}`,
          label: skill.interface?.displayName ?? skill.name,
          meta: skill.interface?.shortDescription ?? skill.description,
          status: skill.enabled ? "enabled" : "disabled",
          badges: [skill.scope, "skill"],
        }))}
      />

      <SettingsDataList
        title="Diagnostics integration status"
        emptyLabel="当前没有诊断接入状态。"
        items={[
          {
            id: "video-performance",
            label: "视频播放性能",
            meta: "解码、渲染、卡顿、hilog 关联需要真实运行诊断数据。",
            status: "待接入 API",
          },
          {
            id: "webview-debug",
            label: "WebView 调试",
            meta: "JS 注入、生命周期、权限、网络和证书需要项目分析与日志流接入。",
            status: "待接入 API",
          },
          {
            id: "browser-control",
            label: "浏览器 / 电脑操控",
            meta: "调试动作需要明确权限、审批和审计后才能暴露为可执行按钮。",
            status: "待接入 API",
          },
        ]}
      />
    </div>
  );
}
