import { CalendarClock, FolderOpen, Pause, Play, Plus, RotateCw, ShieldCheck, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { requestAdvancedRuntime } from "../../app-server/advancedRuntimeClient";
import type { DesktopAutomationController } from "../scheduled/useDesktopAutomations";
import type { AutomationCadence, DesktopAutomation, DesktopAutomationDraft } from "../scheduled/automationTypes";
import "./advancedRuntime.css";

const cadenceLabels: Record<AutomationCadence, string> = {
  daily: "每天",
  hourly: "每小时",
  once: "仅一次",
  weekly: "每周",
};

type AutomationState = {
  backgroundPolicy?: "continueWhileAppServerRuns" | "stopWhenClientDisconnects" | null;
  clientConnected?: boolean;
  jobCount?: number;
  pendingRecoveryCount?: number;
  notificationPendingCount?: number;
  recovered?: Array<{ jobId: string; action: string }>;
};

type AutomationEvent = {
  eventId?: string;
  jobId?: string;
  kind?: string;
  occurredAt?: number;
  threadId?: string | null;
  detail?: string;
};

type BotStatus = {
  exists?: boolean;
  enabled?: boolean;
  valid?: boolean;
  connections?: Array<{ platform?: string; label?: string; readiness?: string; credentialConfigured?: boolean; endpoint?: string | null }>;
  issues?: Array<{ platform?: string; field?: string; message?: string }>;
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
  const [runtimeState, setRuntimeState] = useState<AutomationState | null>(null);
  const [events, setEvents] = useState<AutomationEvent[]>([]);
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [observabilityError, setObservabilityError] = useState<string | null>(null);
  const sorted = useMemo(
    () => [...automations.automations].sort((left, right) => left.nextRunAt - right.nextRunAt),
    [automations.automations],
  );

  const refreshObservability = useCallback(async () => {
    if (runtime.connection.status !== "connected") return;
    setObservabilityError(null);
    try {
      const [state, exported, bot] = await Promise.all([
        requestAdvancedRuntime<AutomationState>(runtime.connection.url, "hcodeAutomation/state/read", {
          now: Math.floor(Date.now() / 1000),
          clientConnected: true,
        }),
        requestAdvancedRuntime<{ events?: AutomationEvent[] }>(runtime.connection.url, "hcodeAutomation/event/export", { fromAt: null, toAt: null }),
        requestAdvancedRuntime<BotStatus>(runtime.connection.url, "hcodeBot/status/read", {}),
      ]);
      setRuntimeState(state);
      setEvents(exported.events ?? []);
      setBotStatus(bot);
    } catch (error) {
      setObservabilityError(error instanceof Error ? error.message : "自动化可靠性状态读取失败");
    }
  }, [runtime.connection.status, runtime.connection.url]);

  useEffect(() => { void refreshObservability(); }, [refreshObservability]);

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
      await refreshObservability();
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
      await refreshObservability();
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "启动失败");
    }
  }

  const policy = runtimeState?.backgroundPolicy === "continueWhileAppServerRuns"
    ? "app-server 存活时继续"
    : runtimeState?.backgroundPolicy === "stopWhenClientDisconnects"
      ? "客户端断开即停止"
      : "Runtime 未返回";

  return (
    <div className="workspace-page scheduled-page">
      <header className="workspace-page-header">
        <div>
          <h2>已安排与可靠性</h2>
          <p>本地创建和运行自动化；服务端提供恢复决策、持久化事件、通知积压和 Bot 状态。</p>
        </div>
        <div className="workspace-page-actions">
          <button className="workspace-action-button" type="button" onClick={() => { void automations.refresh(); void refreshObservability(); }}><RotateCw size={15} />刷新</button>
          <button className="workspace-action-button primary" type="button" onClick={openNew}><Plus size={15} />新建</button>
        </div>
      </header>

      {operationState || automations.error || observabilityError ? <p className="integration-note">{operationState ?? automations.error ?? observabilityError}</p> : null}

      <div className="advanced-runtime-metrics">
        <div className="advanced-runtime-metric"><span>本地安排</span><strong>{automations.automations.length}</strong></div>
        <div className="advanced-runtime-metric"><span>Runtime 持久化任务</span><strong>{runtimeState?.jobCount ?? "--"}</strong></div>
        <div className="advanced-runtime-metric"><span>等待恢复</span><strong>{runtimeState?.pendingRecoveryCount ?? "--"}</strong></div>
        <div className="advanced-runtime-metric"><span>待投递通知</span><strong>{runtimeState?.notificationPendingCount ?? "--"}</strong></div>
        <div className="advanced-runtime-metric"><span>后台策略</span><strong style={{ fontSize: 14 }}>{policy}</strong></div>
      </div>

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

      <section className="advanced-runtime-card" style={{ marginTop: 18 }}>
        <header><div><h3>启动恢复决策</h3><p>Runtime 根据持久化状态决定补跑或跳过错过的执行。</p></div><ShieldCheck size={18} /></header>
        <div className="advanced-runtime-list">{(runtimeState?.recovered ?? []).map((item) => <article className="advanced-runtime-row" key={`${item.jobId}:${item.action}`}><div className="advanced-runtime-row-main"><strong>{item.jobId}</strong><small>{item.action === "runCatchUp" ? "已排队补跑一次" : "按策略跳过错过运行"}</small></div><span className="advanced-runtime-badge">{item.action}</span></article>)}{!runtimeState?.recovered?.length ? <div className="advanced-runtime-empty">没有恢复或跳过决策。</div> : null}</div>
      </section>

      <section className="advanced-runtime-card" style={{ marginTop: 18 }}>
        <header><div><h3>持久化事件时间线</h3><p>来自 hcodeAutomation/event/export</p></div></header>
        <div className="advanced-runtime-list">{events.slice().reverse().map((event, index) => <article className="advanced-runtime-row" key={event.eventId ?? index}><div className="advanced-runtime-row-main"><strong>{event.kind ?? "automation event"}</strong><small>{event.detail ?? "无详情"}</small><code>{event.jobId ?? "--"}{event.threadId ? ` / ${event.threadId}` : ""}</code></div><time>{event.occurredAt ? new Date(event.occurredAt * 1000).toLocaleString("zh-CN") : "--"}</time></article>)}{!events.length ? <div className="advanced-runtime-empty">Runtime 没有返回持久化事件。</div> : null}</div>
      </section>

      <section className="advanced-runtime-card" style={{ marginTop: 18 }}>
        <header><div><h3>Bot 与人工审批桥</h3><p>自动化和 Bot 共用现有 Agent Core 与审批边界。</p></div></header>
        <div className="advanced-runtime-grid">
          <div><strong>Bot 配置</strong><p>{botStatus?.exists ? "存在" : "未配置"} · {botStatus?.enabled ? "启用" : "停用"} · {botStatus?.valid ? "有效" : "未通过校验"}</p></div>
          <div><strong>连接</strong><p>{botStatus?.connections?.length ?? 0} 个平台连接</p></div>
          <div><strong>当前待审批</strong><p>{runtime.pendingApprovals.length} 项</p></div>
          <div><strong>客户端连接</strong><p>{runtimeState?.clientConnected ? "已向 Runtime 报告连接" : "未确认"}</p></div>
        </div>
        <div className="advanced-runtime-list" style={{ marginTop: 12 }}>{runtime.pendingApprovals.map((approval) => <article className="advanced-runtime-row" key={String(approval.id)}><div className="advanced-runtime-row-main"><strong>{approval.title}</strong><small>{approval.description}</small></div><div className="advanced-runtime-actions"><button type="button" onClick={() => runtime.answerApproval(approval.id, "decline")}>拒绝</button><button type="button" onClick={() => runtime.answerApproval(approval.id, "accept")}>批准</button></div></article>)}</div>
      </section>
    </div>
  );
}
