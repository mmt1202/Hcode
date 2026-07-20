import { useMemo, useState } from 'react';
import { TaskLifecycleMature, type TaskAgentState, type TaskLifecycleController, type TaskLifecycleSnapshot } from '@/features/task-lifecycle-mature';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';

const unavailable = (reason: string) => ({ available: false, reason });

const HISTORICAL_AGENT_STATES = new Set(['completed', 'shutdown', 'not_found']);

function agentState(status: { type: string }): TaskAgentState {
  if (status.type === 'active' || status.type === 'running') return 'working';
  if (status.type === 'systemError' || status.type === 'failed') return 'failed';
  if (status.type === 'idle' || status.type === 'interrupted') return 'waiting';
  if (status.type === 'completed') return 'completed';
  if (status.type === 'shutdown' || status.type === 'not_found') return 'stopped';
  return 'queued';
}

function historicalAgentLabel(status: string) {
  if (status === 'completed') return '完成';
  if (status === 'shutdown') return '已关闭';
  return '已关闭 · Runtime 未找到';
}

export function TaskLifecycleSurface() {
  const { methods } = useAppServer();
  const activeTaskId = useAppStore((state) => state.activeThreadId);
  const setActiveThread = useAppStore((state) => state.setActiveThread);
  const threads = useAppStore((state) => state.threads);
  const [hideAgentHistory, setHideAgentHistory] = useState(false);
  const historicalAgents = useMemo(() => {
    if (!activeTaskId) return [];
    return Array.from(threads.values()).filter((thread) => thread.parentThreadId === activeTaskId && HISTORICAL_AGENT_STATES.has(thread.status.type)).sort((left, right) => right.updatedAt - left.updatedAt);
  }, [activeTaskId, threads]);
  const controller = useMemo<TaskLifecycleController>(() => ({
    async load(taskId): Promise<TaskLifecycleSnapshot> {
      const state = useAppStore.getState();
      const tasks = Array.from(state.threads.values())
        .filter((thread) => !thread.ephemeral && Boolean(thread.name?.trim() || thread.preview.trim()))
        .sort((left, right) => right.updatedAt - left.updatedAt);
      const requestedTaskId = taskId ?? state.activeThreadId ?? undefined;
      const candidate = requestedTaskId ? state.threads.get(requestedTaskId) : undefined;
      const selected = candidate && !candidate.ephemeral && Boolean(candidate.name?.trim() || candidate.preview.trim()) ? candidate : undefined;
      return {
        activeTaskId: selected?.id,
        history: tasks.map((thread) => ({ id: thread.id, title: thread.name?.trim() || thread.preview.trim(), preview: thread.preview || undefined, cwd: thread.cwd, createdAt: thread.createdAt * 1000, updatedAt: thread.updatedAt * 1000, forkedFrom: thread.forkedFromId ? { taskId: thread.forkedFromId } : undefined })),
        title: selected && (selected.name?.trim() || selected.preview.trim()) ? { taskId: selected.id, title: selected.name?.trim() || selected.preview.trim(), source: selected.name?.trim() ? 'manual' : 'automatic', updatedAt: selected.updatedAt * 1000 } : undefined,
        queue: [], fileReferences: [], reviews: [], usage: undefined,
        agents: selected ? Array.from(state.threads.values()).filter((thread) => thread.parentThreadId === selected.id && !HISTORICAL_AGENT_STATES.has(thread.status.type)).map((thread) => ({ id: thread.id, name: thread.agentNickname ?? thread.name ?? thread.id, role: thread.agentRole ?? '未指定角色', state: agentState(thread.status), updatedAt: thread.updatedAt * 1000 })) : [],
        errors: [], refreshedAt: Date.now(),
        capabilities: {
          history: { available: true }, fork: { available: Boolean(methods), reason: methods ? undefined : 'HCode Runtime 尚未就绪。' }, rename: { available: Boolean(methods), reason: methods ? undefined : 'HCode Runtime 尚未就绪。' },
          remove: unavailable('删除需要 Runtime 删除预检 API，当前 v2 未提供。'), drafts: unavailable('当前 v2 未提供任务草稿 API。'), queue: unavailable('当前 v2 未提供 Turn 队列 API。'), usage: unavailable('当前 v2 未提供任务 Usage/Cost API。'), transfer: unavailable('当前 v2 未提供任务导入导出 API。'), fileReferences: unavailable('当前 v2 未提供任务文件引用 API。'), inlineReview: unavailable('当前 v2 未提供行内审阅 API。'), preview: unavailable('当前 v2 未提供任务预览 API。'), agents: { available: true }, retry: unavailable('当前 v2 未提供任务级重试 API。'),
        },
      };
    },
    async fork(source) {
      if (!methods) throw new Error('HCode Runtime 尚未就绪。');
      const response = await methods.threadFork({ threadId: source.taskId, lastTurnId: source.turnId ?? null });
      const title = response.thread.name?.trim() || response.thread.preview.trim();
      if (!title) throw new Error('Runtime 返回了未物化任务，客户端不会展示或打开它。');
      return { task: { id: response.thread.id, title, preview: response.thread.preview || undefined, cwd: response.thread.cwd, createdAt: response.thread.createdAt * 1000, updatedAt: response.thread.updatedAt * 1000, forkedFrom: { taskId: source.taskId, turnId: source.turnId } }, source };
    },
    async rename(taskId, title) {
      if (!methods) throw new Error('HCode Runtime 尚未就绪。');
      await methods.threadSetName({ threadId: taskId, name: title });
      return { taskId, title, source: 'manual', updatedAt: Date.now() };
    },
  }), [methods]);

  const openTask = (taskId: string) => {
    if (!methods) return;
    void methods.threadResume({ threadId: taskId }).then((response) => setActiveThread(response.thread.id));
  };
  return <details className="hcode-task-lifecycle"><summary>任务生命周期、分叉与协作</summary><TaskLifecycleMature controller={controller} taskId={activeTaskId ?? undefined} onOpenTask={openTask} /><section className="agent-history-boundary" aria-label="历史智能体"><header><div><strong>历史智能体</strong><span>{historicalAgents.length}</span></div><label><input type="checkbox" checked={hideAgentHistory} onChange={(event) => setHideAgentHistory(event.target.checked)} />隐藏历史记录</label></header>{!hideAgentHistory ? <details><summary>查看已完成或关闭的智能体 ({historicalAgents.length})</summary>{historicalAgents.length ? <div>{historicalAgents.map((agent) => <article key={agent.id}><span data-state={agent.status.type}>{historicalAgentLabel(agent.status.type)}</span><div><strong>{agent.agentNickname ?? agent.name ?? agent.id}</strong><small>{agent.agentRole ?? '未指定角色'} · {new Date(agent.updatedAt * 1000).toLocaleString()}</small></div></article>)}</div> : <p>暂无历史智能体记录。</p>}</details> : <p>历史记录已隐藏，审计数据仍保留。</p>}</section></details>;
}
