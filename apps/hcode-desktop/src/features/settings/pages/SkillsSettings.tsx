import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FolderRoot,
  Puzzle,
  Search,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { readUserSkillRoots } from "../../../app-server/hcodeSkillRoots";
import type { SkillMetadata } from "../../../generated/app-server/v2/SkillMetadata";
import { useRegisterSettingsPageState, useSettingsWorkbench } from "../SettingsWorkbench";

type SkillEntry = {
  cwd: string;
  skill: SkillMetadata;
};

type SkillFilter = "all" | "enabled" | "repo" | "user" | "system" | "hcode";

const filterOptions: Array<{ id: SkillFilter; label: string }> = [
  { id: "all", label: "全部" },
  { id: "enabled", label: "已启用" },
  { id: "repo", label: "当前项目" },
  { id: "user", label: "用户" },
  { id: "system", label: "系统" },
  { id: "hcode", label: "HCode" },
];

export function skillDescription(skill: SkillMetadata) {
  return skill.interface?.shortDescription ?? skill.shortDescription ?? skill.description ?? "Skill 未返回描述";
}

export function isHcodeSkill(skill: SkillMetadata) {
  const name = skill.name.toLowerCase();
  const path = String(skill.path).toLowerCase();
  return name.includes("hcode") || path.includes("hcode");
}

export function parseSkillRoots(value: string): string[] {
  return [...new Set(value
    .split(/\r?\n|,/)
    .map((root) => root.trim())
    .filter(Boolean))];
}

export function isAbsoluteSkillRoot(value: string): boolean {
  return /^[a-zA-Z]:[\\/]/.test(value) || value.startsWith("\\\\") || value.startsWith("/");
}

function scopeLabel(scope: SkillMetadata["scope"]) {
  switch (scope) {
    case "repo": return "当前项目";
    case "user": return "用户";
    case "system": return "系统内置";
    case "admin": return "企业托管";
  }
}

function entryKey(entry: SkillEntry) {
  return `${entry.cwd}:${entry.skill.path}`;
}

function matchesFilter(entry: SkillEntry, filter: SkillFilter) {
  switch (filter) {
    case "enabled": return entry.skill.enabled;
    case "repo": return entry.skill.scope === "repo";
    case "user": return entry.skill.scope === "user";
    case "system": return entry.skill.scope === "system" || entry.skill.scope === "admin";
    case "hcode": return isHcodeSkill(entry.skill);
    case "all": return true;
  }
}

function skillSearchText(entry: SkillEntry) {
  const { cwd, skill } = entry;
  return [
    skill.name,
    skill.interface?.displayName,
    skillDescription(skill),
    skill.description,
    skill.scope,
    String(skill.path),
    cwd,
    skill.interface?.defaultPrompt,
    ...(skill.dependencies?.tools ?? []).flatMap((tool) => [tool.type, tool.value, tool.description, tool.transport]),
  ].filter(Boolean).join(" ").toLowerCase();
}

export function SkillsSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const { activeScope, advancedMode } = useSettingsWorkbench();
  const entries = runtime.skills?.data ?? [];
  const skills = useMemo<SkillEntry[]>(() => entries.flatMap((entry) => entry.skills.map((skill) => ({ cwd: entry.cwd, skill }))), [entries]);
  const loadErrors = useMemo(() => entries.flatMap((entry) => entry.errors.map((error) => ({ cwd: entry.cwd, error }))), [entries]);
  const enabledCount = skills.filter(({ skill }) => skill.enabled).length;
  const hcodeCount = skills.filter(({ skill }) => isHcodeSkill(skill)).length;
  const [operationState, setOperationState] = useState<string | null>(null);
  const initialRoots = readUserSkillRoots();
  const [extraRootsText, setExtraRootsText] = useState(() => initialRoots.join("\n"));
  const [savedRoots, setSavedRoots] = useState(initialRoots);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SkillFilter>("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(() => skills[0] ? entryKey(skills[0]) : null);
  const [savingRoots, setSavingRoots] = useState(false);
  const roots = parseSkillRoots(extraRootsText);
  const rootErrors = roots.filter((root) => !isAbsoluteSkillRoot(root)).map((root) => `Skill root 必须是绝对路径：${root}`);
  const rootsDirty = JSON.stringify(roots) !== JSON.stringify(savedRoots);

  const visibleSkills = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return skills
      .filter((entry) => matchesFilter(entry, filter))
      .filter((entry) => !normalized || skillSearchText(entry).includes(normalized))
      .sort((left, right) => {
        if (left.skill.enabled !== right.skill.enabled) return left.skill.enabled ? -1 : 1;
        return (left.skill.interface?.displayName ?? left.skill.name).localeCompare(right.skill.interface?.displayName ?? right.skill.name);
      });
  }, [filter, query, skills]);

  const selectedEntry = skills.find((entry) => entryKey(entry) === selectedKey) ?? visibleSkills[0] ?? null;

  useEffect(() => {
    if (!selectedEntry && visibleSkills[0]) setSelectedKey(entryKey(visibleSkills[0]));
  }, [selectedEntry, visibleSkills]);

  async function toggleSkill(skill: SkillMetadata) {
    if (skill.scope === "admin") {
      setOperationState(`${skill.name} 由企业策略管理，不能在本机修改`);
      return;
    }
    setOperationState(`正在${skill.enabled ? "禁用" : "启用"} ${skill.name}…`);
    try {
      const response = await runtime.setSkillEnabled({
        enabled: !skill.enabled,
        name: null,
        path: String(skill.path),
      });
      await runtime.refreshCapabilityState();
      setOperationState(`${skill.name} 已${response.effectiveEnabled ? "启用" : "禁用"}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "保存 Skill 配置失败");
    }
  }

  async function saveExtraRoots(): Promise<boolean> {
    if (rootErrors.length) return false;
    setSavingRoots(true);
    setOperationState("正在保存额外 Skill 根目录…");
    try {
      await runtime.setSkillsExtraRoots({ extraRoots: roots });
      await runtime.refreshCapabilityState();
      setSavedRoots(roots);
      setExtraRootsText(roots.join("\n"));
      setOperationState(`已保存 ${roots.length} 个额外根目录`);
      return true;
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "保存 Skill roots 失败");
      return false;
    } finally {
      setSavingRoots(false);
    }
  }

  function resetExtraRoots() {
    setExtraRootsText(savedRoots.join("\n"));
    setOperationState(null);
  }

  useRegisterSettingsPageState({
    pageId: "skills",
    dirty: rootsDirty,
    saving: savingRoots,
    validationErrors: rootErrors,
    save: saveExtraRoots,
    reset: resetExtraRoots,
  });

  async function copyPath(path: string) {
    await navigator.clipboard.writeText(path);
    setOperationState("Skill 路径已复制");
  }

  return <div className="settings-skills-workbench">
    <section className="settings-skills-overview" data-setting-id="skills.enabled" tabIndex={-1}>
      <div className="settings-skills-overview-copy">
        <span><Puzzle size={19} /></span>
        <div><h2>Skills 管理中心</h2><p>管理项目、用户、系统和 HCode Skills，并查看真实依赖与加载状态。</p></div>
      </div>
      <div className="settings-skills-summary">
        <div><span>全部</span><strong>{skills.length}</strong></div>
        <div><span>已启用</span><strong>{enabledCount}</strong></div>
        <div><span>HCode</span><strong>{hcodeCount}</strong></div>
        <div><span>加载错误</span><strong>{loadErrors.length}</strong></div>
      </div>
      <span className="settings-state-pill">{activeScope === "workspace" ? "当前项目视图" : "全部作用域"}</span>
      {runtime.errors["skills/list"] ? <p className="settings-error-note">{runtime.errors["skills/list"]}</p> : null}
      {operationState ? <p className="integration-note">{operationState}</p> : null}
    </section>

    <section className="settings-skills-browser">
      <header className="settings-skills-browser-toolbar">
        <label className="settings-skills-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索名称、描述、路径或 Tool 依赖" /></label>
        <div className="settings-skills-filters" role="group" aria-label="Skill 分类">
          {filterOptions.map((option) => <button aria-pressed={filter === option.id} key={option.id} type="button" onClick={() => setFilter(option.id)}>{option.label}</button>)}
        </div>
      </header>

      <div className="settings-skills-layout">
        <div className="settings-skill-list" data-setting-id="skills.enabled" tabIndex={-1}>
          {visibleSkills.map((entry) => {
            const { skill } = entry;
            const key = entryKey(entry);
            const selected = selectedEntry ? entryKey(selectedEntry) === key : false;
            return <article data-selected={selected ? "true" : "false"} key={key} onClick={() => setSelectedKey(key)}>
              <span className="settings-skill-icon"><Wrench size={15} /></span>
              <div>
                <header><strong>{skill.interface?.displayName ?? skill.name}</strong><em>{scopeLabel(skill.scope)}</em></header>
                <p>{skillDescription(skill)}</p>
                <div className="settings-skill-badges">
                  {isHcodeSkill(skill) ? <span>HCode</span> : null}
                  {skill.interface ? <span>Interface</span> : <span>SKILL.md</span>}
                  {skill.dependencies?.tools.length ? <span>{skill.dependencies.tools.length} 依赖</span> : null}
                </div>
              </div>
              <button type="button" disabled={skill.scope === "admin"} onClick={(event) => { event.stopPropagation(); void toggleSkill(skill); }}>{skill.scope === "admin" ? "托管" : skill.enabled ? "已启用" : "已禁用"}</button>
            </article>;
          })}
          {!visibleSkills.length ? <div className="settings-model-empty"><Puzzle size={22} /><strong>没有匹配的 Skill</strong><span>调整分类或搜索关键词，或检查加载错误。</span></div> : null}
        </div>

        <aside className="settings-skill-detail" data-setting-id="skills.details" tabIndex={-1}>
          {selectedEntry ? <>
            <header>
              <span className="settings-skill-detail-icon"><Wrench size={18} /></span>
              <div><h3>{selectedEntry.skill.interface?.displayName ?? selectedEntry.skill.name}</h3><p>{skillDescription(selectedEntry.skill)}</p></div>
              <span className={`settings-skill-enabled${selectedEntry.skill.enabled ? " is-enabled" : ""}`}>{selectedEntry.skill.enabled ? "已启用" : "已禁用"}</span>
            </header>
            <dl>
              <div><dt>Scope</dt><dd>{scopeLabel(selectedEntry.skill.scope)}</dd></div>
              <div><dt>来源根目录</dt><dd>{selectedEntry.cwd}</dd></div>
              <div><dt>Skill 路径</dt><dd>{String(selectedEntry.skill.path)}</dd></div>
              <div><dt>界面声明</dt><dd>{selectedEntry.skill.interface ? "SKILL.json / Interface" : "仅 SKILL.md"}</dd></div>
            </dl>
            <div className="settings-skill-detail-actions">
              <button type="button" onClick={() => void copyPath(String(selectedEntry.skill.path))}><Copy size={13} />复制路径</button>
              <button type="button" disabled={selectedEntry.skill.scope === "admin"} onClick={() => void toggleSkill(selectedEntry.skill)}>{selectedEntry.skill.scope === "admin" ? <ShieldCheck size={13} /> : <CheckCircle2 size={13} />}{selectedEntry.skill.scope === "admin" ? "企业托管" : selectedEntry.skill.enabled ? "禁用 Skill" : "启用 Skill"}</button>
            </div>
            {selectedEntry.skill.interface?.defaultPrompt ? <section><h4>默认提示</h4><pre>{selectedEntry.skill.interface.defaultPrompt}</pre></section> : null}
            <section>
              <h4>Tool 依赖</h4>
              {selectedEntry.skill.dependencies?.tools.length ? <div className="settings-skill-dependencies">{selectedEntry.skill.dependencies.tools.map((tool, index) => <article key={`${tool.type}:${tool.value}:${index}`}>
                <strong>{tool.type} · {tool.value}</strong>
                <span>{tool.description ?? tool.transport ?? tool.command ?? tool.url ?? "Runtime 未返回说明"}</span>
              </article>)}</div> : <p>没有声明 Tool 依赖。</p>}
            </section>
          </> : <div className="settings-model-empty"><Wrench size={22} /><strong>选择一个 Skill</strong><span>查看来源、提示和 Tool 依赖。</span></div>}
        </aside>
      </div>
    </section>

    <section className="settings-field-group settings-advanced-only" data-setting-id="skills.roots" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>额外 Skill 根目录</h2><p>只管理用户添加的绝对路径；HCode 内置、项目和系统根目录由 Runtime 自动发现。</p></div><span className="settings-card-symbol"><FolderRoot size={18} /></span></header>
      <label className="settings-wide-control"><span>每行一个绝对路径</span><textarea value={extraRootsText} placeholder="D:\\Skills\n/home/user/skills" onChange={(event) => setExtraRootsText(event.target.value)} /></label>
      <div className="settings-skill-root-preview">{roots.map((root) => <span className={isAbsoluteSkillRoot(root) ? "is-valid" : "is-invalid"} key={root}>{isAbsoluteSkillRoot(root) ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}{root}</span>)}</div>
      {rootErrors.map((error) => <p className="settings-error-note" key={error}>{error}</p>)}
      {advancedMode ? <p className="integration-note">保存会调用真实 `skills/extraRoots/set`，不会修改内置或项目 Skill 根目录。</p> : null}
    </section>

    {loadErrors.length ? <section className="settings-field-group" data-setting-id="skills.errors" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>加载错误</h2><p>这些目录或 SKILL.md 无法被 Runtime 正常解析。</p></div><span className="settings-card-symbol"><AlertTriangle size={18} /></span></header>
      <div className="settings-skill-errors">{loadErrors.map(({ cwd, error }) => <article key={`${cwd}:${error.path}:${error.message}`}>
        <strong>{error.path}</strong><span>{error.message}</span><code>{cwd}</code>
      </article>)}</div>
    </section> : null}
  </div>;
}
