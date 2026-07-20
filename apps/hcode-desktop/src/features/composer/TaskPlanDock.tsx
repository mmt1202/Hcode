import { ArrowDown, ArrowUp, Check, ChevronDown, Circle, History, LoaderCircle, LocateFixed, Pencil, RefreshCcw, SquareCheckBig } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export function TaskPlanDock({ runtime }: { runtime: AppServerRuntimeController }) {
  const livePlan = runtime.selectedThread?.activePlan;
  const history = runtime.selectedThread?.planHistory ?? [];
  const [expanded, setExpanded] = useState(true);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const plan = historyIndex >= 0 ? history[historyIndex] ?? livePlan : livePlan;

  useEffect(() => {
    if (livePlan?.turnId) { setExpanded(true); setHistoryIndex(-1); }
  }, [livePlan?.turnId]);

  const changed = useMemo(() => {
    if (!livePlan || history.length < 2) return false;
    return JSON.stringify(history.at(-2)?.steps) !== JSON.stringify(livePlan.steps);
  }, [history, livePlan]);

  if (!plan?.steps.length) return null;
  const completed = plan.steps.filter((step) => step.status === "completed").length;
  const activeStep = plan.steps.find((step) => step.status === "inProgress");
  const failed = Boolean(runtime.selectedThread?.lastTurnError) || runtime.selectedThread?.status === "systemError";

  async function requestStepAction(step: string, action: "complete" | "retry") {
    setActionStatus(action === "retry" ? "正在请求重试步骤…" : "正在请求调整计划…");
    const instruction = action === "retry" ? `重新执行计划步骤：${step}` : `请将计划步骤标记为完成并继续：${step}`;
    try {
      if (runtime.selectedThread?.activeTurnId) await runtime.steerSelectedTurn(instruction);
      else await runtime.sendMessage(instruction);
      setActionStatus("请求已发送给 Agent");
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : "计划操作失败");
    }
  }

  async function adjustPlan(instruction: string) {
    setActionStatus("正在请求调整计划…");
    try {
      if (runtime.selectedThread?.activeTurnId) await runtime.steerSelectedTurn(instruction);
      else await runtime.sendMessage(instruction);
      setActionStatus("计划调整请求已发送给 Agent");
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : "计划调整失败");
    }
  }

  function renameStep(step: string) {
    const next = window.prompt("修改计划步骤", step)?.trim();
    if (next && next !== step) void adjustPlan(`调整当前计划：将步骤“${step}”改为“${next}”，保留其他步骤及其完成状态。`);
  }

  return <section aria-label="当前任务计划" className={`task-plan-dock${expanded ? " expanded" : ""}`}>
    <button aria-expanded={expanded} className="task-plan-summary" onClick={() => setExpanded((value) => !value)} type="button">
      <span className="task-plan-progress"><span style={{ width: `${Math.round((completed / plan.steps.length) * 100)}%` }} /></span>
      <span><strong>{activeStep?.step ?? (completed === plan.steps.length ? "计划执行完成" : "执行任务计划")}</strong><small>{completed}/{plan.steps.length} 已完成{changed ? " · 计划已更新" : ""}</small></span><ChevronDown size={15} />
    </button>
    {expanded ? <div className="task-plan-content">
      <header className="task-plan-history"><History size={14} /><select aria-label="计划历史版本" onChange={(event) => setHistoryIndex(Number(event.target.value))} value={historyIndex}><option value={-1}>当前计划</option>{history.map((entry, index) => <option key={`${entry.turnId}-${entry.updatedAt}`} value={index}>版本 {index + 1} · {new Date(entry.updatedAt).toLocaleTimeString()}</option>)}</select></header>
      {plan.explanation ? <p>{plan.explanation}</p> : null}
      <ol>{plan.steps.map((step, index) => <li data-status={step.status} key={step.step}>
        {step.status === "completed" ? <Check size={14} /> : step.status === "inProgress" ? <LoaderCircle className="spin" size={14} /> : <Circle size={12} />}
        <button className="task-plan-step-label" onClick={() => window.dispatchEvent(new CustomEvent("hcode:timelineSearch", { detail: { query: step.step, turnId: plan.turnId } }))} title="在时间线中定位相关工具和输出" type="button">{step.step}</button>
        <span className="task-plan-step-actions">
          <button aria-label="定位步骤输出" onClick={() => window.dispatchEvent(new CustomEvent("hcode:timelineSearch", { detail: { query: step.step, turnId: plan.turnId } }))} type="button"><LocateFixed size={13} /></button>
          <button aria-label="编辑计划步骤" onClick={() => renameStep(step.step)} type="button"><Pencil size={13} /></button>
          <button aria-label="上移计划步骤" disabled={index === 0} onClick={() => void adjustPlan(`调整当前计划：将步骤“${step.step}”上移到“${plan.steps[index - 1]?.step}”之前，保留所有步骤状态。`)} type="button"><ArrowUp size={13} /></button>
          <button aria-label="下移计划步骤" disabled={index === plan.steps.length - 1} onClick={() => void adjustPlan(`调整当前计划：将步骤“${step.step}”下移到“${plan.steps[index + 1]?.step}”之后，保留所有步骤状态。`)} type="button"><ArrowDown size={13} /></button>
          {step.status !== "completed" ? <button aria-label="请求标记步骤完成" onClick={() => void requestStepAction(step.step, "complete")} type="button"><SquareCheckBig size={13} /></button> : null}
          {failed && step.status === "inProgress" ? <button aria-label="重新执行失败步骤" onClick={() => void requestStepAction(step.step, "retry")} type="button"><RefreshCcw size={13} /></button> : null}
        </span>
      </li>)}</ol>
      {completed === plan.steps.length ? <div className="task-plan-result"><Check size={14} /><span>所有计划步骤已完成；最终结果以当前 Turn 的 Agent 总结和文件变更为准。</span><button onClick={() => void adjustPlan("计划已经全部完成。请生成最终结果总结：列出完成内容、修改文件、验证状态、仍存在的风险和下一步建议；不要重复执行已完成步骤。") } type="button">生成结果总结</button></div> : null}
      {actionStatus ? <small className="task-plan-action-status">{actionStatus}</small> : null}
    </div> : null}
  </section>;
}
