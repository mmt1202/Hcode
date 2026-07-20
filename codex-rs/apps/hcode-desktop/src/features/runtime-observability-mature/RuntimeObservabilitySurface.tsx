import { useMemo } from 'react';
import { useAppStore } from '@/stores/appStore';

function presentPath(path: string, platformOs: string | undefined) {
  const normalizedOs = platformOs?.toLocaleLowerCase() ?? 'unknown';
  if (path.startsWith('/mnt/') && /^[a-z]$/i.test(path[5] ?? '')) {
    const drive = path[5].toUpperCase();
    return { label: `WSL 映射到 Windows`, value: `${drive}:\\${path.slice(7).split('/').join('\\')}` };
  }
  if (normalizedOs.includes('windows')) return { label: 'Windows 路径', value: path.split('/').join('\\') };
  if (normalizedOs.includes('darwin') || normalizedOs.includes('mac')) return { label: 'macOS 路径', value: path.split('\\').join('/') };
  if (normalizedOs.includes('linux')) return { label: 'Linux 路径', value: path.split('\\').join('/') };
  return { label: 'Runtime 路径', value: path };
}

export function RuntimeObservabilitySurface() {
  const runtimeConnection = useAppStore((state) => state.runtimeConnection);
  const serverInfo = useAppStore((state) => state.serverInfo);
  const selectedProjectCwd = useAppStore((state) => state.selectedProjectCwd);
  const threads = useAppStore((state) => state.threads);
  const activeThreadId = useAppStore((state) => state.activeThreadId);
  const navigationHistory = useAppStore((state) => state.navigationHistory);
  const navigationIndex = useAppStore((state) => state.navigationIndex);
  const navigateHistory = useAppStore((state) => state.navigateHistory);
  const activeTask = activeThreadId ? threads.get(activeThreadId) : undefined;
  const subAgents = useMemo(() => activeTask ? Array.from(threads.values()).filter((thread) => thread.parentThreadId === activeTask.id) : [], [activeTask, threads]);
  const path = selectedProjectCwd ? presentPath(selectedProjectCwd, serverInfo?.platformOs) : null;
  const retryInMs = runtimeConnection.nextRetryAt ? Math.max(0, runtimeConnection.nextRetryAt - Date.now()) : null;

  return <main className="hcode-runtime-wait" aria-live="polite">
    <strong>Runtime 可观测性</strong>
    <p>连接状态：{runtimeConnection.status}{runtimeConnection.reason ? ` · ${runtimeConnection.reason}` : ''}</p>
    {runtimeConnection.status !== 'connected' && <p>{runtimeConnection.nextRetryAt ? `第 ${runtimeConnection.reconnectAttempt} 次重连将在约 ${Math.ceil((retryInMs ?? 0) / 1000)} 秒后尝试。` : '当前没有可安排的重连。'}</p>}
    {path && <p>{path.label}：<code>{path.value}</code></p>}
    <section>
      <strong>同 Core 子 Agent</strong>
      {!activeTask ? <p>选择任务后显示其同 Core 子 Agent 状态。</p> : !subAgents.length ? <p>当前任务没有 Runtime 已报告的子 Agent。</p> : <ul>{subAgents.map((agent) => <li key={agent.id}>{agent.agentNickname ?? agent.name ?? agent.id} · {agent.agentRole ?? '未指定角色'} · {agent.status.type}</li>)}</ul>}
    </section>
    <section>
      <strong>导航历史</strong>
      <p>{navigationHistory.length ? `${navigationIndex + 1} / ${navigationHistory.length}` : '尚无历史记录'}</p>
      <button type="button" disabled={navigationIndex <= 0} onClick={() => navigateHistory('back')}>后退</button>
      <button type="button" disabled={navigationIndex >= navigationHistory.length - 1} onClick={() => navigateHistory('forward')}>前进</button>
    </section>
  </main>;
}
