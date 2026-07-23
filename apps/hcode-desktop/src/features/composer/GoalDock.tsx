import {
  CheckCircle2,
  ChevronDown,
  CirclePause,
  CirclePlay,
  Flag,
  Pencil,
  RotateCcw,
  Target,
  Trash2,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import {
  goalContinuationPrompt,
  goalProgress,
  onTaskModeChanged,
  readTaskMode,
} from "./composerOrchestration";

const STATUS_COPY: Record<string, { label: string; tone: string }> = {
  active: { label: "执行中", tone: "active" },
  paused: { label: "已暂停", tone: "paused" },
  blocked: { label: "被阻塞", tone: "blocked" },
  usageLimited: { label: "用量受限", tone: "blocked" },
  budgetLimited: { label: "预算受限", tone: "blocked" },
  complete: { label: "已完成", tone: "complete" },
};

function durationLabel(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

export function GoalDock({ runtime }: { runtime: AppServerRuntimeController }) {
  const threadId = runtime.selectedThreadId;
  const goal = runtime.selectedThreadGoal;
  const plan = runtime.selectedThread?.activePlan;
  const [taskMode, setTaskMode] = useState(() => readTaskMode(threadId));
  const [expanded, setExpanded] = useState(() => localStorage.getItem(`hcode:goal-dock:expanded:${threadId ?? "new"}`) !== "false");
  const [editing, setEditing] = useState(false);
  const [objective, setObjective] = useState(goal?.objective ?? "");
  const [tokenBudget, setTokenBudget] = useState(goal?.tokenBudget ? String(goal.tokenBudget) : "");
  const [statusText, setStatusText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => onTaskModeChanged(threadId, setTaskMode), [threadId]);
  useEffect(() => {
    setObjective(goal?.objective ?? "");
    setTokenBudget(goal?.tokenBudget ? String(goal.tokenBudget) : "");
    if (goal) setExpanded(true);
  }, [goal?.objective, goal?.status, goal?.tokenBudget, goal?.updatedAt]);
  useEffect(() => {
    localStorage.setItem(`hcode:goal-dock:expanded:${threadId ?? "new"}`, String(expanded));
  }, [expanded, threadId]);

  const progress = goalProgress({
    goalStatus: goal?.status,
    planSteps: plan?.steps,
    tokenBudget: goal?.tokenBudget,
    tokensUsed: goal?.tokensUsed,
  });
  const completedSteps = plan?.steps.filter((step) => step.status === "completed").length ?? 0;
  const activeStep = plan?.steps.find((step) => step.status === "inProgress")?.step ?? null;
  const status = STATUS_COPY[goal?.status ?? (taskMode === "goal" ? "paused" : "")] ?? { label: "未开始", tone: "idle" };
  const visible = taskMode === "goal" || Boolean(goal);
  const canSave = Boolean(objective.trim()) && Boolean(threadId);
  const stats = useMemo(() => {
    if (!goal) return [];
    const result = [
      { label: "运行时长", value: durationLabel(goal.timeUsedSeconds) },
      { label: "已用 Token", value: goal.tokensUsed.toLocaleString() },
    ];
    if (goal.tokenBudget) result.push({ label: "Token 预算", value: goal.tokenBudget.toLocaleString() });
    if (plan?.steps.length) result.push({ label: "计划", value: `${completedSteps}/${plan.steps.length}` });
    return result;
  }, [completedSteps, goal, plan?.steps.length]);

  if (!visible) return null;

  async function runAction(label: string, action: () => Promise<unknown>) {
    setBusy(true);
    setStatusText(`${label}…`);
    try {
      await action();
      runtime.refresh();
      setStatusText(`${label}完成`);
    } catch (error) {
      setStatusText(error instanceof Error ? error.message : `${label}失败`);
    } finally {
      setBusy(false);
    }
  }

  async function saveGoal() {
    if (!threadId || !objective.trim()) return;
    const parsedBudget = tokenBudget.trim() ? Number(tokenBudget) : null;
    await runAction("保存目标", () => runtime.setSelectedThreadGoal({
      objective: objective.trim(),
      status: goal?.status ?? "paused",
      tokenBudget: Number.isFinite(parsedBudget) && (parsedBudget ?? 0) > 0 ? parsedBudget : null,
    }));
    setEditing(false);
  }

  async function startOrResume() {
    if (!threadId || !objective.trim()) return;
    await runAction(goal?.status === "paused" || goal?.status === "blocked" ? "继续目标" : "开始目标", async () => {
      await runtime.setSelectedThreadGoal({
        objective: objective.trim(),
        status: "active",
        tokenBudget: goal?.tokenBudget ?? (tokenBudget.trim() ? Number(tokenBudget) : null),
      });
      if (!runtime.selectedThread?.activeTurnId) {
        await runtime.sendMessage(goalContinuationPrompt(objective.trim()));
      }
    });
  }

  async function pauseGoal() {
    await runAction("暂停目标", async () => {
      if (runtime.selectedThread?.activeTurnId) await runtime.interruptSelectedTurn();
      await runtime.setSelectedThreadGoal({ status: "paused" });
    });
  }

  async function completeGoal() {
    await runAction("完成目标", () => runtime.setSelectedThreadGoal({ status: "complete" }));
  }

  async function clearGoal() {
    if (!window.confirm("清除当前目标及其目标状态？对话和文件修改不会被删除。")) return;
    await runAction("清除目标", runtime.clearSelectedThreadGoal);
    setEditing(false);
  }

  return (
    <section className={`goal-dock ${expanded ? "expanded" : ""}`} aria-label="当前持续目标" data-status={status.tone}>
      <button className="goal-dock-summary" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} type="button">
        <span className="goal-dock-icon"><Target size={15} /></span>
        <span className="goal-dock-copy">
          <strong>{goal?.objective || "设置持续目标"}</strong>
          <small>{status.label}{activeStep ? ` · ${activeStep}` : ""}</small>
        </span>
        <span className="goal-dock-progress" aria-label={`目标进度 ${progress}%`}><i style={{ width: `${progress}%` }} /></span>
        <span className={`goal-dock-status is-${status.tone}`}>{progress}%</span>
        <ChevronDown size={15} />
      </button>

      {expanded ? <div className="goal-dock-content">
        {editing || !goal ? <div className="goal-dock-editor">
          <label>
            <span>目标内容</span>
            <textarea value={objective} onChange={(event) => setObjective(event.target.value)} placeholder="描述需要持续推进的目标、完成标准和边界…" rows={3} />
          </label>
          <label>
            <span>Token 预算（可选）</span>
            <input min={1} onChange={(event) => setTokenBudget(event.target.value)} placeholder="例如 120000" type="number" value={tokenBudget} />
          </label>
          <div className="goal-dock-editor-actions">
            {goal ? <button onClick={() => { setEditing(false); setObjective(goal.objective); }} type="button">取消</button> : null}
            <button className="primary" disabled={!canSave || busy} onClick={() => void saveGoal()} type="button">保存目标</button>
          </div>
        </div> : <>
          <div className="goal-dock-overview">
            <div className="goal-dock-objective"><Flag size={14} /><p>{goal.objective}</p><button aria-label="编辑目标" onClick={() => setEditing(true)} type="button"><Pencil size={13} /></button></div>
            {stats.length ? <dl>{stats.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl> : null}
          </div>
          {plan?.steps.length ? <div className="goal-dock-plan-preview">
            <header><span>目标执行计划</span><small>{completedSteps}/{plan.steps.length} 已完成</small></header>
            <ol>{plan.steps.slice(0, 5).map((step) => <li data-status={step.status} key={step.step}><i /> <span>{step.step}</span></li>)}</ol>
            {plan.steps.length > 5 ? <small>还有 {plan.steps.length - 5} 个步骤，可在计划面板展开查看</small> : null}
          </div> : null}
        </>}

        <div className="goal-dock-actions">
          {goal?.status === "active"
            ? <button disabled={busy} onClick={() => void pauseGoal()} type="button"><CirclePause size={14} />暂停</button>
            : <button className="primary" disabled={busy || !objective.trim()} onClick={() => void startOrResume()} type="button"><CirclePlay size={14} />{goal ? "继续目标" : "开始目标"}</button>}
          {goal && goal.status !== "complete" ? <button disabled={busy} onClick={() => void completeGoal()} type="button"><CheckCircle2 size={14} />标记完成</button> : null}
          {goal?.status === "complete" ? <button disabled={busy} onClick={() => void runAction("重新打开目标", () => runtime.setSelectedThreadGoal({ status: "paused" }))} type="button"><RotateCcw size={14} />重新打开</button> : null}
          {goal ? <button className="danger" disabled={busy} onClick={() => void clearGoal()} type="button"><Trash2 size={14} />清除</button> : null}
        </div>
        {goal?.status === "blocked" || goal?.status === "usageLimited" || goal?.status === "budgetLimited" ? <div className="goal-dock-blocked"><XCircle size={14} /><span>{goal.status === "usageLimited" ? "Provider 用量限制阻止目标继续。" : goal.status === "budgetLimited" ? "目标已达到预算限制。" : "目标被阻塞，需要补充信息、授权或修复失败步骤。"}</span></div> : null}
        {statusText ? <small className="goal-dock-action-status">{statusText}</small> : null}
      </div> : null}
    </section>
  );
}
