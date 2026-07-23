import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Circle,
  CirclePause,
  CirclePlay,
  Clock3,
  History,
  LoaderCircle,
  LocateFixed,
  Pencil,
  RefreshCcw,
  SkipForward,
  SquareCheckBig,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { HCodeSelect, type HCodeSelectOption } from "../../ui/select";
import { onTaskModeChanged, readTaskMode } from "./composerOrchestration";

export function TaskPlanDock({ runtime }: { runtime: AppServerRuntimeController }) {
  const threadId = runtime.selectedThreadId;
  const livePlan = runtime.selectedThread?.activePlan;
  const history = runtime.selectedThread?.planHistory ?? [];
  const [taskMode, setTaskMode] = useState(() => readTaskMode(threadId));
  const [expanded, setExpanded] = useState(() => localStorage.getItem(`hcode:plan-dock:expanded:${threadId ?? "new"}`) !== "false");
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const plan = historyIndex >= 0 ? history[historyIndex] ?? livePlan : livePlan;

  useEffect(() => onTaskModeChanged(threadId, setTaskMode), [threadId]);
  useEffect(() => setTaskMode(readTaskMode(threadId)), [threadId]);
  useEffect(() => {
    if (livePlan?.turnId) { setExpanded(true); setHistoryIndex(-1); }
  }, [livePlan?.turnId]);
  useEffect(() => {
    localStorage.setItem(`hcode:plan-dock:expanded:${threadId ?? "new"}`, String(expanded));
  }, [expanded, threadId]);

  const changed = useMemo(() => {
    if (!livePlan || history.length < 2) return false;
    return JSON.stringify(history.at(-2)?.steps) !== JSON.stringify(livePlan.steps);
  }, [history, livePlan]);

  if (taskMode === "goal" || !plan?.steps.length) return null;
  const completed = plan.steps.filter((step) => step.status === "completed").length;
  const activeStep = plan.steps.find((step) => step.status === "inProgress");
  const failed = Boolean(runtime.selectedThread?.lastTurnError) || runtime.selectedThread?.status === "systemError";
  const waitingApproval = runtime.pendingApprovals.some((approval) => approval.threadId === threadId && approval.status === "pending");
  const activeTurn = Boolean(runtime.selectedThread?.activeTurnId);
  const progress = Math.round((completed / plan.steps.length) * 100);
  const summaryStatus = waitingApproval ? "等待授权" : failed ? "执行失败" : activeTurn ? "执行中" : completed === plan.steps.length ? "已完成" : "已暂停";
  const historyOptions: HCodeSelectOption<string>[] = [
    { value: "-1", label: "当前计划", description: livePlan?.turnId ? `Turn ${livePlan.turnId.slice(0, 8)}` : "实时版本" },
    ...history.map((entry, index) => ({ value: String(index), label: `版本 ${index + 1}`, description: new Date(entry.updatedAt).toLocaleString() })),
  ];

  async function runAction(label: string, action: () => Promise<unknown>) {
    setBusy(true);
    setActionStatus(`${label}…`);
    try {
      await action();
      setActionStatus(`${label}完成`);
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : `${label}失败`);
    } finally {
      setBusy(false);
    }
  }

  async function requestPlanChange(instruction: string, label = "调整计划") {
    await runAction(label, async () => {
      if (runtime.selectedThread?.activeTurnId) await runtime.steerSelectedTurn(instruction);
      else await runtime.sendMessage(instruction);
    });
  }

  function renameStep(step: string) {
    const next = window.prompt("修改计划步骤", step)?.trim();
    if (next && next !== step) void requestPlanChange(`调整当前计划：将步骤“${step}”改为“${next}”，保留其他步骤和完成状态。`);
  }

  async function pausePlan() {
    await runAction("暂停计划", runtime.interruptSelectedTurn);
  }

  async function resumePlan() {
    await requestPlanChange("继续执行当前计划。先核对已完成步骤、失败原因和现有文件变更，从第一个未完成或失败步骤恢复，不要重复已完成工作。", "继续计划");
  }

  return <section aria-label="当前任务计划" className={`task-plan-dock${expanded ? " expanded" : ""}`} data-status={waitingApproval ? "approval" : failed ? "failed" : activeTurn ? "active" : completed === plan.steps.length ? "complete" : "paused"}>
    <button aria-expanded={expanded} className="task-plan-summary" onClick={() => setExpanded((value) => !value)} type="button">
      <span className="task-plan-progress"><span style={{ width: `${progress}%` }} /></span>
      <span><strong>{activeStep?.step ?? (completed === plan.steps.length ? "计划执行完成" : "执行任务计划")}</strong><small>{completed}/{plan.steps.length} 已完成 · {summaryStatus}{changed ? " · 计划已更新" : ""}</small></span>
      <span className="task-plan-percent">{progress}%</span>
      <ChevronDown size={15} />
    </button>

    {expanded ? <div className="task-plan-content">
      <header className="task-plan-toolbar">
        <div className="task-plan-history"><History size={14} /><HCodeSelect ariaLabel="计划历史版本" onChange={(value) => setHistoryIndex(Number(value))} options={historyOptions} size="sm" value={String(historyIndex)} /></div>
        <div className="task-plan-runtime-actions">
          {activeTurn ? <button disabled={busy} onClick={() => void pausePlan()} type="button"><CirclePause size={13} />暂停</button> : completed < plan.steps.length ? <button disabled={busy} onClick={() => void resumePlan()} type="button"><CirclePlay size={13} />继续</button> : null}
          {waitingApproval ? <span className="task-plan-waiting"><Clock3 size={12} />等待授权</span> : null}
        </div>
      </header>
      {plan.explanation ? <p className="task-plan-explanation">{plan.explanation}</p> : null}
      <ol>{plan.steps.map((step, index) => <li data-status={failed && step.status === "inProgress" ? "failed" : waitingApproval && step.status === "inProgress" ? "waitingApproval" : step.status} key={`${index}:${step.step}`}>
        {step.status === "completed" ? <Check size={14} /> : step.status === "inProgress" ? failed ? <RefreshCcw size={14} /> : waitingApproval ? <Clock3 size={14} /> : <LoaderCircle className="spin" size={14} /> : <Circle size={12} />}
        <button className="task-plan-step-label" onClick={() => window.dispatchEvent(new CustomEvent("hcode:timelineSearch", { detail: { query: step.step, turnId: plan.turnId } }))} title="在时间线中定位相关工具和输出" type="button">{step.step}</button>
        <span className="task-plan-step-actions">
          <button aria-label="定位步骤输出" onClick={() => window.dispatchEvent(new CustomEvent("hcode:timelineSearch", { detail: { query: step.step, turnId: plan.turnId } }))} type="button"><LocateFixed size={13} /></button>
          <button aria-label="编辑计划步骤" disabled={busy} onClick={() => renameStep(step.step)} type="button"><Pencil size={13} /></button>
          <button aria-label="上移计划步骤" disabled={busy || index === 0} onClick={() => void requestPlanChange(`调整当前计划：将步骤“${step.step}”上移到“${plan.steps[index - 1]?.step}”之前，保留所有步骤状态。`)} type="button"><ArrowUp size={13} /></button>
          <button aria-label="下移计划步骤" disabled={busy || index === plan.steps.length - 1} onClick={() => void requestPlanChange(`调整当前计划：将步骤“${step.step}”下移到“${plan.steps[index + 1]?.step}”之后，保留所有步骤状态。`)} type="button"><ArrowDown size={13} /></button>
          {step.status !== "completed" ? <button aria-label="标记步骤完成" disabled={busy} onClick={() => void requestPlanChange(`请将计划步骤标记为完成并继续：${step.step}`, "更新步骤")} type="button"><SquareCheckBig size={13} /></button> : null}
          {step.status !== "completed" ? <button aria-label="跳过计划步骤" disabled={busy} onClick={() => void requestPlanChange(`跳过计划步骤“${step.step}”，说明跳过原因，并继续后续未完成步骤。`, "跳过步骤")} type="button"><SkipForward size={13} /></button> : null}
          {step.status === "pending" ? <button aria-label="删除计划步骤" disabled={busy} onClick={() => void requestPlanChange(`从当前计划中删除尚未开始的步骤“${step.step}”，保留其他步骤和状态。`, "删除步骤")} type="button"><Trash2 size={13} /></button> : null}
          {failed && step.status === "inProgress" ? <button aria-label="重新执行失败步骤" disabled={busy} onClick={() => void requestPlanChange(`重新执行计划步骤：${step.step}。先检查失败原因和已经产生的变更，不要重复成功操作。`, "重试步骤")} type="button"><RefreshCcw size={13} /></button> : null}
        </span>
      </li>)}</ol>
      {completed === plan.steps.length ? <div className="task-plan-result"><Check size={14} /><span>所有计划步骤已完成；最终结果以当前 Turn 总结、验证和文件变更为准。</span><button onClick={() => void requestPlanChange("计划已经全部完成。请生成最终结果总结：列出完成内容、修改文件、验证状态、仍存在的风险和下一步建议；不要重复执行已完成步骤。", "生成总结")} type="button">生成结果总结</button></div> : null}
      {actionStatus ? <small className="task-plan-action-status">{actionStatus}</small> : null}
    </div> : null}
  </section>;
}
