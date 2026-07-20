import { useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { readUserSkillRoots } from "../../../app-server/hcodeSkillRoots";
import type { SkillMetadata } from "../../../generated/app-server/v2/SkillMetadata";
import { SettingsDataList } from "./SettingsDataList";

function skillDescription(skill: SkillMetadata) {
  return skill.interface?.shortDescription ?? skill.shortDescription ?? skill.description ?? "Skill 未返回描述";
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
  const [operationState, setOperationState] = useState<string | null>(null);
  const [extraRootsText, setExtraRootsText] = useState(() => readUserSkillRoots().join("\n"));

  async function toggleSkill(skill: SkillMetadata) {
    setOperationState(`正在调用 skills/config/write：${skill.name}`);
    try {
      const response = await runtime.setSkillEnabled({
        enabled: !skill.enabled,
        name: null,
        path: String(skill.path),
      });
      setOperationState(`${skill.name} effectiveEnabled=${response.effectiveEnabled}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "保存 skill 配置失败");
    }
  }

  async function saveExtraRoots() {
    const extraRoots = extraRootsText
      .split(/\r?\n|,/)
      .map((root) => root.trim())
      .filter(Boolean);
    setOperationState("正在调用 skills/extraRoots/set...");
    try {
      await runtime.setSkillsExtraRoots({ extraRoots });
      setOperationState(`已保存 ${extraRoots.length} 个 extra root`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "保存 skill roots 失败");
    }
  }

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

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Skill 操作</h2>
            <p>
              启停调用真实 <code>skills/config/write</code>；HCode 内置 Skills 自动注册，
              此处只管理用户额外根目录。
            </p>
          </div>
          <span className="settings-state-pill">{enabledCount}/{skills.length} enabled</span>
        </header>
        {operationState ? <p className="integration-note">{operationState}</p> : null}
        <div className="settings-data-list">
          {skills.map(({ cwd, skill }) => (
            <article className="settings-data-row" key={`${cwd}:${skill.path}:actions`}>
              <div>
                <strong>{skill.interface?.displayName ?? skill.name}</strong>
                <p>{cwd} · {skill.path}</p>
              </div>
              <button type="button" onClick={() => void toggleSkill(skill)}>
                {skill.enabled ? "禁用" : "启用"}
              </button>
            </article>
          ))}
        </div>
        <div className="settings-inline-form single">
          <label>
            <span>Extra roots</span>
            <textarea
              value={extraRootsText}
              placeholder="每行一个 skill root 绝对路径"
              onChange={(event) => setExtraRootsText(event.target.value)}
            />
          </label>
          <button type="button" onClick={() => void saveExtraRoots()}>
            保存 roots
          </button>
        </div>
      </section>

      {loadErrors.length ? (
        <SettingsDataList
          title="Skill load errors"
          emptyLabel="没有 skill 加载错误。"
          items={loadErrors.map(({ cwd, error }) => ({
            id: `${cwd}:${error.path}:${error.message}`,
            label: error.path,
            meta: error.message,
            status: cwd,
          }))}
        />
      ) : null}

      <p className="integration-note">
        当前页面通过真实 app-server 读取 skill roots，并保存启用状态和 extra roots。
      </p>
    </div>
  );
}
