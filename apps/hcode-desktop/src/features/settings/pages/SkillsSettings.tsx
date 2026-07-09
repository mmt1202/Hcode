import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { SkillMetadata } from "../../../generated/app-server/v2/SkillMetadata";
import { SettingsDataList } from "./SettingsDataList";

function skillDescription(skill: SkillMetadata) {
  return skill.interface?.shortDescription ?? skill.shortDescription ?? skill.description ?? "No description returned";
}

function isHcodeSkill(skill: SkillMetadata) {
  const name = skill.name.toLowerCase();
  const path = String(skill.path).toLowerCase();
  return name.includes("hcode") || path.includes("hcode");
}

export function SkillsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const entries = runtime.skills?.data ?? [];
  const skills = entries.flatMap((entry) => entry.skills.map((skill) => ({ cwd: entry.cwd, skill })));
  const loadErrors = entries.flatMap((entry) =>
    entry.errors.map((error) => ({ cwd: entry.cwd, error })),
  );
  const enabledCount = skills.filter(({ skill }) => skill.enabled).length;
  const hcodeCount = skills.filter(({ skill }) => isHcodeSkill(skill)).length;

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <h2>Skills runtime summary</h2>
        <div className="settings-metric-grid">
          <div>
            <span>Roots</span>
            <strong>{entries.length}</strong>
          </div>
          <div>
            <span>Skills</span>
            <strong>{skills.length}</strong>
          </div>
          <div>
            <span>Enabled</span>
            <strong>{enabledCount}</strong>
          </div>
          <div>
            <span>HCode</span>
            <strong>{hcodeCount}</strong>
          </div>
        </div>
        {runtime.errors["skills/list"] ? <p className="integration-note">{runtime.errors["skills/list"]}</p> : null}
      </section>

      <SettingsDataList
        title="Skill roots"
        emptyLabel={runtime.errors["skills/list"] ?? "app-server 返回 0 个 skill root。"}
        items={entries.map((entry) => ({
          id: entry.cwd,
          label: entry.cwd,
          meta: `${entry.skills.length} skills`,
          status: entry.errors.length ? `${entry.errors.length} errors` : "loaded",
          details: [
            `Enabled: ${entry.skills.filter((skill) => skill.enabled).length}`,
            `Scopes: ${Array.from(new Set(entry.skills.map((skill) => skill.scope))).join(", ") || "none"}`,
          ],
        }))}
      />

      <SettingsDataList
        title="Skills"
        emptyLabel={runtime.errors["skills/list"] ?? "app-server 返回 0 个 skill。"}
        items={skills.map(({ cwd, skill }) => ({
          id: `${cwd}:${skill.path}`,
          label: skill.interface?.displayName ?? skill.name,
          meta: skillDescription(skill),
          status: skill.enabled ? "enabled" : "disabled",
          details: [
            `Path: ${skill.path}`,
            `Root: ${cwd}`,
            `Scope: ${skill.scope}`,
            `Interface: ${skill.interface ? "declared" : "SKILL.md only"}`,
          ],
          badges: [
            skill.scope,
            skill.enabled ? "enabled" : "disabled",
            ...(isHcodeSkill(skill) ? ["HCode"] : []),
          ],
        }))}
      />

      {loadErrors.length ? (
        <SettingsDataList
          title="Skill load errors"
          emptyLabel="No skill load errors."
          items={loadErrors.map(({ cwd, error }) => ({
            id: `${cwd}:${error.path}:${error.message}`,
            label: error.path,
            meta: error.message,
            status: cwd,
          }))}
        />
      ) : null}

      <section className="settings-field-group">
        <h2>Integration status</h2>
        <p className="integration-note">
          当前页面只展示 <code>skills/list</code> 的真实返回。添加路径、移除路径、刷新缓存和查看 skill
          原文需要 app-server 暴露写入或详情 RPC 后再接入，客户端不会展示未绑定真实后端的假操作。
        </p>
      </section>
    </div>
  );
}
