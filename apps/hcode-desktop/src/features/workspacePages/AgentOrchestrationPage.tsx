import { Bot, CheckCircle2, Clock3, History, Play, RefreshCw, ShieldAlert, Users } from "lucide-react";
import { useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { requestAdvancedRuntime } from "../../app-server/advancedRuntimeClient";
import "./advancedRuntime.css";

type ThreadRecord = {
  id: string;
  name?: string | null;
  preview?: string | null;
  cwd?: string | null;
  updatedAt?: number;
  createdAt?: number;
  status?: { type?: string } | string;
  parentThreadId?: string | null;
  forkedFromId?: string | null;
  agentNickname?: string | null;
  agentRole?: string | null;
};

function statusOf(thread: ThreadRecord) {
  return typeof thread.status === "string" ? thread.status : thread.status?.type ?? "unknown";
}

function isHistorical(status: string) {
  return ["completed", "shutdown", "not_found", "failed", "systemError"].includes(status);
}

function label(thread: ThreadRecord) {
  return thread.agentNickname?.trim() || thread.name?.trim() || thread.preview?.trim() || thread.id;
}

export function AgentOrchestrationPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const [hideHistory, setHideHistory] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const threads = (runtime.threadList?.data ?? []) as unknown as ThreadRecord[];
  const activeId = runtime.selectedThreadId;
  const active = threads.find((thread) => thread.id === activeId) ?? null;
  const children = useMemo(() => activeId ? threads.filter((thread) => thread.parentThreadId === activeId) : [], [activeId, threads]);
  const liveAgents = children.filter((thread) => !isHistorical(statusOf(thread)));
  const historicalAgents = children.filter((thread) => isHistorical(statusOf(thread)));
  const approvals = runtime.pendingApprovals.filter((approval) => !activeId || approval.threadId === activeId);

  async function openThread(threadId: string) {
    setStatus("正在打开任务…");
    try {
      await runtime.selectThread(threadId);
      setStatus("任务已打开");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "打开任务失败");
    }
  }

  async function resumeThread(threadId: string) {
    setStatus("正在恢复任务…");
    try {
      await requestAdvancedRuntime(runtime.connection.url, "thread/resume", { threadId });
      await runtime.selectThread(threadId);
      setStatus("任务已恢复");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "恢复任务失败");
    }
  }

  return <div className="advanced-runtime-page agent-orchestration-page">
    <header className="workspace-page-header">
      <div><h2>Agent 编排中心</h2><p>查看任务、子 Agent、角色、执行状态、审批和历史审计记录。</p></div>
      <div className="workspace-page-actions"><button className="workspace-action-button" type="button" onClick={runtime.refresh}><RefreshCw size={15} />刷新 Runtime</button></div>
    </header>
    {status ? <p className="integration-note">{status}</p> : null}

    <div className="advanced-runtime-metrics">
      <div className="advanced-runtime-metric"><span>任务总数</span><strong>{threads.length}</strong></div>
      <div className="advanced-runtime-metric"><span>运行中 Agent</span><strong>{liveAgents.length}</strong></div>
      <div className="advanced-runtime-metric"><span>历史 Agent</span><strong>{historicalAgents.length}</strong></div>
      <div className="advanced-runtime-metric"><span>待审批</span><strong>{approvals.length}</strong></div>
    </div>

    <div className="advanced-runtime-split">
      <section className="advanced-runtime-card">
        <header><div><h3>任务</h3><p>来自真实 thread/list</p></div><Users size={18} /></header>
        <div className="advanced-runtime-list">
          {threads.map((thread) => <article className={`advanced-runtime-row${thread.id === activeId ? " is-selected" : ""}`} key={thread.id}>
            <div className="advanced-runtime-row-main"><strong>{label(thread)}</strong><small>{thread.cwd ?? "无工作目录"}</small><small>{thread.id}</small></div>
            <div className="advanced-runtime-actions"><span className="advanced-runtime-badge">{statusOf(thread)}</span><button type="button" onClick={() => void openThread(thread.id)}>打开</button><button type="button" onClick={() => void resumeThread(thread.id)}><Play size={13} />Resume</button></div>
          </article>)}
          {!threads.length ? <div className="advanced-runtime-empty">Runtime 尚未返回任务。</div> : null}
        </div>
      </section>

      <section className="advanced-runtime-card">
        <header><div><h3>当前任务上下文</h3><p>{active ? label(active) : "尚未选择任务"}</p></div><Bot size={18} /></header>
        {active ? <>
          <div className="advanced-runtime-grid" style={{ marginTop: 12 }}>
            <div><small>状态</small><strong>{statusOf(active)}</strong></div>
            <div><small>角色</small><strong>{active.agentRole ?? "主任务"}</strong></div>
            <div><small>Fork 来源</small><strong>{active.forkedFromId ?? "--"}</strong></div>
            <div><small>更新时间</small><strong>{active.updatedAt ? new Date(active.updatedAt * 1000).toLocaleString("zh-CN") : "--"}</strong></div>
          </div>
          <h3 style={{ marginTop: 18 }}>运行中的子 Agent</h3>
          <div className="advanced-runtime-list">
            {liveAgents.map((agent) => <article className="advanced-runtime-row" key={agent.id}><div className="advanced-runtime-row-main"><strong>{label(agent)}</strong><small>{agent.agentRole ?? "未指定角色"}</small></div><span className="advanced-runtime-badge is-success">{statusOf(agent)}</span></article>)}
            {!liveAgents.length ? <div className="advanced-runtime-empty">没有运行中的子 Agent。</div> : null}
          </div>
        </> : <div className="advanced-runtime-empty">从左侧选择一个真实任务。</div>}
      </section>
    </div>

    <section className="advanced-runtime-card">
      <header><div><h3>审批队列</h3><p>命令、文件和权限请求</p></div><ShieldAlert size={18} /></header>
      <div className="advanced-runtime-list">
        {approvals.map((approval) => <article className="advanced-runtime-row" key={String(approval.id)}>
          <div className="advanced-runtime-row-main"><strong>{approval.title}</strong><small>{approval.description}</small><code>{approval.threadId} / {approval.turnId}</code></div>
          <div className="advanced-runtime-actions"><button type="button" onClick={() => runtime.answerApproval(approval.id, "decline")}>拒绝</button><button type="button" onClick={() => runtime.answerApproval(approval.id, "accept")}>允许一次</button><button type="button" onClick={() => runtime.answerApproval(approval.id, "acceptForSession")}>本任务允许</button></div>
        </article>)}
        {!approvals.length ? <div className="advanced-runtime-empty"><CheckCircle2 size={22} /> 当前没有待审批请求。</div> : null}
      </div>
    </section>

    <section className="advanced-runtime-card">
      <header><div><h3>历史 Agent 审计</h3><p>已完成、关闭、失败或 Runtime 不再存在的子 Agent</p></div><label><input type="checkbox" checked={hideHistory} onChange={(event) => setHideHistory(event.target.checked)} />隐藏历史</label></header>
      {!hideHistory ? <div className="advanced-runtime-list">
        {historicalAgents.map((agent) => <article className="advanced-runtime-row" key={agent.id}><History size={16} /><div className="advanced-runtime-row-main"><strong>{label(agent)}</strong><small>{agent.agentRole ?? "未指定角色"} · {agent.id}</small></div><span className="advanced-runtime-badge"><Clock3 size={12} />{statusOf(agent)}</span></article>)}
        {!historicalAgents.length ? <div className="advanced-runtime-empty">暂无历史 Agent 记录。</div> : null}
      </div> : <p className="advanced-runtime-muted">历史记录已隐藏，Runtime 审计数据未删除。</p>}
    </section>
  </div>;
}
