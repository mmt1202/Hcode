import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsDataList } from "./SettingsDataList";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

export function SkillsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const skills = runtime.skills?.data.flatMap((entry) =>
    entry.skills.map((skill) => ({ cwd: entry.cwd, skill })),
  ) ?? [];
  const enabledCount = skills.filter(({ skill }) => skill.enabled).length;

  return (
    <div className="settings-form-surface">
      <SettingsDataList
        title="真实 Skills 列表"
        emptyLabel={runtime.errors["skills/list"] ?? "app-server 返回 0 个 skill。"}
        items={skills.map(({ cwd, skill }) => ({
          id: `${cwd}:${skill.path}`,
          label: skill.name,
          meta: skill.path,
          status: skill.enabled ? "enabled" : "disabled",
        }))}
      />
      <SettingsFieldGroup
        title="Skills"
        fields={[
          "Codex skills",
          "HCode skills",
          "Skill roots",
          "Scope",
          "Enabled 状态",
          "RunAs",
          "添加 skill 路径",
          "移除 skill 路径",
          "刷新 skills",
          "查看 skill 内容",
          "HCode skill 推荐",
          "hcode-arkts-fix",
          "hcode-arkui-state",
          "hcode-webview-debug",
          "hcode-video-performance",
          "hcode-migration",
          "hcode-appgallery-launch",
        ]}
        values={{
          "Codex skills": `${skills.length}`,
          "Enabled 状态": `${enabledCount} enabled`,
          "HCode skills": `${skills.filter(({ skill }) => skill.name.toLowerCase().includes("hcode")).length}`,
          "Scope": runtime.skills?.data.map((entry) => entry.cwd).join(", ") || "未返回",
          "Skill roots": runtime.skills?.data.map((entry) => entry.cwd).join(", ") || "未返回",
          "刷新 skills": runtime.errors["skills/list"] ?? "available",
        }}
      />
    </div>
  );
}
