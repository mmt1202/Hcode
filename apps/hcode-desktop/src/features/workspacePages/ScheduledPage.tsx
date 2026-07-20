import { CalendarClock, FolderOpen, Pause, Play, Plus, RotateCw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { DesktopAutomationController } from "../scheduled/useDesktopAutomations";
import type { AutomationCadence, DesktopAutomation, DesktopAutomationDraft } from "../scheduled/automationTypes";

const cadenceLabels: Record<AutomationCadence, string> = {
  daily: "每天",
  hourly: "每小时",
  once: "仅一次",
  weekly: "每周",
};

function toLocalDateTime(timestamp: number) {
  const date = new Date(timestamp - new Date(timestamp).getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
}

function defaultDraft(runtime: AppServerRuntimeController): DesktopAutomationDraft {
  return {
    cadence: "once",
    cwd: runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "",
    enabled: true,
    name: "",
    nextRunAt: Date.now() + 60 * 60_000,
    prompt: "",
  };
}

function automationDraft(automation: DesktopAutomation): DesktopAutomationDraft {
  return {
    cadence: automation.cadence,
    cwd: automation.cwd,
    enabled: automation.enabled,
    id: automation.id,
    name: automation.name,
    nextRunAt: automation.nextRunAt,
    prompt: automation.prompt,
  };
}

export function ScheduledPage({ automations, runtime }: {
  automations: DesktopAutomationController;
  runtime: AppServerRuntimeController;
}) {
  const [draft, setDraft] = useState<DesktopAutomationDraft>(() => defaultDraft(runtime));
  const [editorOpen, setEditorOpen] = useState(false);
  const [operationState, setOperationState] = useState<string | null>(null);
  const sorted = useMemo(
    () => [...automations.automations].sort((left, right) => left.nextRunAt - right.nextRunAt),
    [automations.automations],
  );

  function openNew() {
    setDraft(defaultDraft(runtime));
    setEditorOpen(true);
    setOperationState(null);
  }

  async function saveDraft() {
    setOperationState("正在保存…");
    try {
      await automations.save(draft);
      setEditorOpen(false);
      setOperationState("已保存");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "保存失败");
    }
  }

  async function chooseWorkspace() {
    const cwd = await window.hcodeDesktop?.selectWorkspaceDirectory();
    if (cwd) setDraft((current) => ({ ...current, cwd }));
  }

  async function runNow(automation: DesktopAutomation) {
    setOperationState(`正在启动“${automation.name}”…`);
    try {
      await automations.runNow(automation);
      setOperationState("已通过 Codex app-server 启动真实任务");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "启动失败");
    }
  }

  return (
    <div className="workspace-page scheduled-page">
      <header className="workspace-page-header">
        <div>
          <h2>已安排</h2>
          <p>到期后创建真实 Codex 任务；命令、文件修改和审批继续走现有 Agent Core。</p>
        </div>
        <div className="workspace-page-actions">
          <button className="workspace-action-button" type="button" onClick={() => void automations.refresh()}><RotateCw size={15} />刷新</button>
          <button className="workspace-action-button primary" type="button" onClick={openNew}><Plus size={15} />新建</button>
        </div>
      </header>

      {operationState || automations.error ? <p className="integration-note">{operationState ?? automations.error}</p> : null}

      {editorOpen ? (
        <section className="automation-editor">
          <header><div><h3>{draft.id ? "编辑安排" : "新建安排"}</h3><p>HCode 在桌面后台运行时会按本地时间启动任务。</p></div></header>
          <div className="automation-form-grid">
            <label><span>名称</span><input value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder="例如：每天检查 HarmonyOS 构建" /></label>
            <label><span>执行频率</span><select value={draft.cadence} onChange={(event) => setDraft((current) => ({ ...current, cadence: event.target.value as AutomationCadence }))}>{Object.entries(cadenceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label><span>下次执行</span><input type="datetime-local" value={toLocalDateTime(draft.nextRunAt)} onChange={(event) => setDraft((current) => ({ ...current, nextRunAt: new Date(event.target.value).getTime() }))} /></label>
            <label className="automation-workspace-field"><span>工作区</span><div><input value={draft.cwd} onChange={(event) => setDraft((current) => ({ ...current, cwd: event.target.value }))} /><button type="button" aria-label="选择工作区" onClick={() => void chooseWorkspace()}><FolderOpen size={16} /></button></div></label>
            <label className="automation-prompt-field"><span>任务指令</span><textarea rows={5} value={draft.prompt} onChange={(event) => setDraft((current) => ({ ...current, prompt: event.target.value }))} placeholder="描述要由 Codex 完成的真实开发任务" /></label>
          </div>
          <footer><button type="button" onClick={() => setEditorOpen(false)}>取消</button><button className="primary" type="button" disabled={!draft.name.trim() || !draft.cwd.trim() || !draft.prompt.trim() || !Number.isFinite(draft.nextRunAt)} onClick={() => void saveDraft()}>保存安排</button></footer>
        </section>
      ) : null}

      {automations.loading ? <div className="workspace-empty-state">正在读取已安排任务…</div> : null}
      {!automations.loading && sorted.length === 0 ? (
        <div className="workspace-empty-state automation-empty"><CalendarClock size={28} /><h3>还没有已安排任务</h3><p>创建一个定时任务，HCode 会在后台通过真实 app-server 启动它。</p><button type="button" onClick={openNew}>新建安排</button></div>
      ) : null}

      <div className="automation-list">
        {sorted.map((automation) => (
          <article className="automation-card" key={automation.id}>
            <div className="automation-card-icon"><CalendarClock size={19} /></div>
            <div className="automation-card-body">
              <header><div><h3>{automation.name}</h3><p>{cadenceLabels[automation.cadence]} · {new Date(automation.nextRunAt).toLocaleString("zh-CN")}</p></div><span className={automation.enabled ? "enabled" : "paused"}>{automation.enabled ? "已启用" : "已暂停"}</span></header>
              <p className="automation-prompt">{automation.prompt}</p>
              <p className="automation-path" title={automation.cwd}>{automation.cwd}</p>
              {automation.lastError ? <p className="automation-error">{automation.lastError}</p> : null}
              {automation.lastRunAt ? <small>上次运行：{new Date(automation.lastRunAt).toLocaleString("zh-CN")}{automation.lastThreadId ? ` · ${automation.lastThreadId}` : ""}</small> : null}
            </div>
            <div className="automation-actions">
              <button type="button" title="立即运行" onClick={() => void runNow(automation)}><Play size={15} /></button>
              <button type="button" title={automation.enabled ? "暂停" : "启用"} onClick={() => void automations.save({ ...automationDraft(automation), enabled: !automation.enabled })}>{automation.enabled ? <Pause size={15} /> : <Play size={15} />}</button>
              <button type="button" onClick={() => { setDraft(automationDraft(automation)); setEditorOpen(true); }}>编辑</button>
              <button className="danger" type="button" title="删除" onClick={() => void automations.remove(automation.id)}><Trash2 size={15} /></button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
