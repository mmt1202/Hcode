import { useEffect, useMemo, useState } from 'react';
import { Timeline, type TimelineItem } from '@/features/conversation-workspace';
import { ComposerRuntimeMature, type ComposerRuntimeController } from '@/features/composer-runtime-mature';
import { TerminalRuntimePanel, type CommandPlan, type TerminalRuntimeBridge } from '@/features/terminal-runtime-mature';
import { AgentOrchestrationRuntime, createAgentOrchestrationController } from '@/features/agent-orchestration-runtime-mature';
import { useCommandCenterRuntime } from '@/features/command-center-runtime-mature/useCommandCenterRuntime';
import type { CommandCenterRuntimeController, RuntimeCommand, RuntimeCommandContext } from '@/features/command-center-runtime-mature/types';
import { ProjectsRuntimeMature, type ProjectThread, type ProjectsRuntimeController } from '@/features/projects-runtime-mature';
import { buildTurnInput } from '@/features/threads/composerInput';
import { getDisplayItems, type DisplayItem } from '@/stores/threadReducer';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import { useFeatureRuntime } from './runtimeRequest';
import type { Thread } from '@generated/app-server/v2/Thread';

const unavailable = (reason: string) => ({ available: false, reason });

function toTimelineItem(item: DisplayItem): TimelineItem | null {
  const status = item.commandStatus === 'inProgress' ? 'running' : item.commandStatus === 'failed' ? 'failed' : 'completed';
  switch (item.type) {
    case 'userMessage': return { id: item.id, type: 'user', text: item.text ?? '' };
    case 'agentMessage': return { id: item.id, type: 'assistant', markdown: item.markdown ?? '', streaming: item.isStreaming };
    case 'reasoning': return { id: item.id, type: 'reasoning', content: [...(item.summary ?? []), ...(item.reasoningContent ?? [])].join('\n'), streaming: item.isStreaming };
    case 'commandExecution': return { id: item.id, type: 'command', command: item.command ?? '', output: item.output, exitCode: item.exitCode ?? undefined, status };
    case 'fileChange': return { id: item.id, type: 'fileChange', changes: (item.changes ?? []).map((change, index) => { const value = change as { path?: string; type?: string }; return { path: value.path ?? `change-${index + 1}`, kind: value.type === 'delete' ? 'delete' : value.type === 'add' ? 'add' : 'modify' }; }) };
    case 'mcpTool': return { id: item.id, type: 'tool', name: `${item.server ?? 'MCP'} / ${item.tool ?? 'tool'}`, input: JSON.stringify(item.toolArguments ?? {}, null, 2), status };
    case 'approval': return item.approval ? { id: item.id, type: 'approval', request: { id: item.approval.requestId, title: item.approval.type === 'fileChange' ? '文件修改请求' : '命令执行请求', details: JSON.stringify(item.approval.payload, null, 2), allowSession: true } } : null;
    case 'warning': return { id: item.id, type: 'notice', tone: 'warning', text: item.message ?? '' };
    default: return null;
  }
}

export function CentralConversationSurface() {
  const { methods, isReady } = useAppServer();
  const state = useAppStore();
  const activeThreadId = state.activeThreadId ?? undefined;
  const cwd = state.selectedProjectCwd ?? undefined;
  const turns = activeThreadId ? state.turnsByThread.get(activeThreadId) : undefined;
  const runningTurn = turns ? Array.from(turns.values()).find((turn) => turn.status === 'inProgress') : undefined;
  const items = useMemo(() => activeThreadId ? getDisplayItems(activeThreadId, state).map(toTimelineItem).filter((item): item is TimelineItem => item !== null) : [], [activeThreadId, state]);
  const controller = useMemo<ComposerRuntimeController>(() => ({
    async load(threadId, projectCwd) {
      const skills = methods ? await methods.skillsList({ cwds: projectCwd ? [projectCwd] : [] }).then((response) => response.data.flatMap((entry) => entry.skills.filter((skill) => skill.enabled).map((skill) => ({ id: skill.path, name: skill.name, path: skill.path, description: skill.description, enabled: true })))).catch(() => []) : [];
      return {
        threadId, cwd: projectCwd, isRunning: Boolean(runningTurn),
        models: state.models.map((model) => ({ id: model.id, label: model.displayName, description: model.description, reasoningEfforts: ['minimal', 'low', 'medium', 'high', 'xhigh'] })),
        skills, slashCommands: [],
        capabilities: {
          threadStart: methods && projectCwd ? { available: true } : unavailable(!projectCwd ? 'unavailable: no project cwd is selected' : 'unavailable: thread/start is not connected'),
          turnStart: methods ? { available: true } : unavailable('unavailable: turn/start is not connected'),
          turnInterrupt: methods && runningTurn ? { available: true } : unavailable('unavailable: no running turn is available to interrupt'),
          skills: methods ? { available: true } : unavailable('unavailable: skills/list is not connected'),
          models: { available: state.models.length > 0, reason: state.models.length ? undefined : 'unavailable: model/list has not returned models' },
          attachments: window.hcode?.pickAttachments ? { available: true } : unavailable('unavailable: trusted desktop attachment picker is absent'),
          drafts: unavailable('unavailable: app-server does not expose composer draft persistence'),
          approvals: { available: true },
          slashCommands: unavailable('unavailable: app-server does not expose a slash-command registry'),
        },
      };
    },
    async pickAttachments() { return (await window.hcode?.pickAttachments() ?? []).map((path) => ({ id: path, path, name: path.split(/[\\/]/).at(-1) ?? path, kind: /\.(png|jpe?g|gif|webp)$/i.test(path) ? 'image' as const : 'file' as const })); },
    async startThread(projectCwd, selection) { if (!methods || !projectCwd) throw new Error('unavailable: thread/start requires a connected Runtime and project cwd'); const response = await methods.threadStart({ cwd: projectCwd, model: selection?.modelId ?? null, approvalPolicy: selection?.approvalMode as never ?? null }); state.setActiveThread(response.thread.id); return response.thread.id; },
    async startTurn(submission) { if (!methods || !submission.threadId) throw new Error('unavailable: turn/start requires a materialized thread'); const selectedSkills = (await this.load(submission.threadId, submission.cwd)).skills.filter((skill) => submission.selection.skillIds.includes(skill.id)).map((skill) => ({ name: skill.name, path: skill.path })); await methods.turnStart({ threadId: submission.threadId, input: buildTurnInput(submission.text, submission.attachments.map((item) => item.path), selectedSkills), cwd: submission.cwd ?? null, model: submission.selection.modelId ?? null, approvalPolicy: submission.selection.approvalMode as never ?? null, effort: submission.selection.reasoningEffort as never ?? null }); },
    async interruptTurn(threadId) { if (!methods || !runningTurn) throw new Error('unavailable: no running turn is available to interrupt'); await methods.turnInterrupt({ threadId, turnId: runningTurn.id }); },
    resolveApproval(requestId, decision) { const approval = useAppStore.getState().pendingApprovals.get(requestId); if (!approval) return Promise.reject(new Error('unavailable: approval request is no longer pending')); approval.resolve(decision); return Promise.resolve(); },
  }), [methods, runningTurn, state]);
  return <section className="hc-workspace"><Timeline items={items} emptyState={<div className="hcode-empty-workspace"><strong>我们该构建什么？</strong><p>选择工作目录，然后描述要完成的任务。</p></div>} onResolveApproval={(id, decision) => void controller.resolveApproval?.(id, decision)} /><ComposerRuntimeMature controller={controller} threadId={activeThreadId} cwd={cwd} onThreadStarted={state.setActiveThread} className={!isReady ? 'is-runtime-unavailable' : undefined} /></section>;
}

function mapThread(thread: Thread): ProjectThread {
  return { id: thread.id, name: thread.name ?? undefined, preview: thread.preview, cwd: thread.cwd ?? undefined, updatedAt: thread.updatedAt * 1000, status: thread.status.type === 'active' ? 'working' : 'idle' };
}

export function ProjectsRuntimeSurface() {
  const { methods } = useAppServer(); const cwd = useAppStore((state) => state.selectedProjectCwd); const setCwd = useAppStore((state) => state.setSelectedProjectCwd); const setThread = useAppStore((state) => state.setActiveThread); const setPanel = useAppStore((state) => state.setActivePanel);
  const controller = useMemo<ProjectsRuntimeController>(() => ({
    async load() { const threads = Array.from(useAppStore.getState().threads.values()).map(mapThread); return { projects: cwd ? [{ cwd, displayName: cwd.split(/[\\/]/).filter(Boolean).at(-1), metadata: [{ label: '来源', value: 'selectedProjectCwd' }] }] : [], activeCwd: cwd ?? undefined, threads, capabilities: { listDirectories: unavailable('unavailable: app-server does not expose a project registry'), selectDirectory: window.hcode?.pickWorkspace ? { available: true } : unavailable('unavailable: trusted desktop directory picker is absent'), recentDirectories: unavailable('unavailable: app-server does not expose recent working directories'), metadata: unavailable('unavailable: app-server does not expose project metadata'), threads: methods ? { available: true } : unavailable('unavailable: thread/list is not connected'), gitStatus: unavailable('unavailable: app-server does not expose git status'), toolchainStatus: unavailable('unavailable: app-server does not expose generic toolchain status'), switchProject: { available: true } }, refreshedAt: Date.now() }; },
    selectDirectory: () => window.hcode?.pickWorkspace() ?? Promise.resolve(null),
    async switchProject(nextCwd) { setCwd(nextCwd); return { cwd: nextCwd, displayName: nextCwd.split(/[\\/]/).filter(Boolean).at(-1) }; },
    async listThreads(projectCwd, query) { if (!methods) throw new Error('unavailable: thread/list is not connected'); const response = await methods.threadList({ cwd: projectCwd, searchTerm: query || null, limit: 100 }); return response.data.map(mapThread); },
  }), [cwd, methods, setCwd]);
  return <ProjectsRuntimeMature controller={controller} initialCwd={cwd ?? undefined} onProjectChanged={setCwd} onOpenThread={(threadId) => { if (!methods) return; void methods.threadResume({ threadId }).then((response) => { setThread(response.thread.id); setPanel('chat'); }); }} />;
}

export function AgentRuntimeSurface() {
  const { methods } = useAppServer(); const setThread = useAppStore((state) => state.setActiveThread); const setPanel = useAppStore((state) => state.setActivePanel);
  const controller = useMemo(() => createAgentOrchestrationController({
    async threadList() { if (!methods) throw new Error('unavailable: thread/list is not connected'); const response = await methods.threadList({ limit: 100 }); return { data: response.data.map((thread) => ({ id: thread.id, name: thread.name, status: thread.status.type, updatedAt: thread.updatedAt * 1000, cwd: thread.cwd })) }; },
    async threadRead(threadId) { if (!methods) throw new Error('unavailable: thread/read is not connected'); const response = await methods.threadRead({ threadId, includeTurns: false }); return { thread: { id: response.thread.id, name: response.thread.name, status: response.thread.status.type, updatedAt: response.thread.updatedAt * 1000, cwd: response.thread.cwd } }; },
    approvals: async () => Array.from(useAppStore.getState().pendingApprovals.values()).map((approval) => ({ id: approval.requestId, threadId: approval.threadId, title: approval.type, kind: approval.type })),
    openThread: async (threadId) => { setThread(threadId); setPanel('chat'); },
    resumeThread: methods ? async (threadId) => { const response = await methods.threadResume({ threadId }); setThread(response.thread.id); setPanel('chat'); } : undefined,
  }), [methods, setPanel, setThread]);
  return <AgentOrchestrationRuntime controller={controller} />;
}

export function TerminalRuntimeSurface() {
  const { request } = useFeatureRuntime();
  const bridge = useMemo<TerminalRuntimeBridge>(() => ({
    listHistory() { return Array.from(useAppStore.getState().itemsByThread.values()).flatMap((items) => Array.from(items.values())).filter((item) => item.type === 'commandExecution').map((item) => ({ processId: item.processId ?? item.id, argv: [item.command], status: item.status, startedAt: 0, exitCode: item.exitCode ?? null })); },
    currentPlan() { const threadId = useAppStore.getState().activeThreadId; const items = threadId ? useAppStore.getState().itemsByThread.get(threadId) : undefined; const item = Array.from(items?.values() ?? []).filter((entry) => entry.type === 'commandExecution').at(-1); return item ? { processId: item.processId ?? item.id, argv: [item.command], cwd: item.cwd ?? null, sandbox: 'unavailable: command item does not expose sandbox policy', approval: 'unavailable: command item does not expose approval policy', status: item.status === 'inProgress' ? 'running' : 'exited' } : null; },
    subscribe(processId, receive) { let previous = ''; const publish = () => { const state = useAppStore.getState(); const item = Array.from(state.itemsByThread.values()).flatMap((items) => Array.from(items.values())).find((entry) => entry.type === 'commandExecution' && (entry.processId ?? entry.id) === processId); if (!item) return; const output = state.commandOutputBuffer.get(item.id) ?? item.aggregatedOutput ?? ''; if (output.length > previous.length) receive({ id: `${item.id}:${output.length}`, stream: 'stdout', text: output.slice(previous.length), receivedAt: Date.now() }); previous = output; }; publish(); return useAppStore.subscribe(publish); },
    async start(_plan: CommandPlan) { throw new Error('unavailable: existing command items cannot be safely replayed as command/exec requests'); },
    async terminate(processId) { await request('command/exec/terminate', { processId }); },
    async reconnect(_processId) { throw new Error('unavailable: app-server does not expose command output replay or reconnect'); },
  }), [request]);
  return <TerminalRuntimePanel request={request} bridge={bridge} />;
}

const COMMANDS: RuntimeCommand[] = [
  { id: 'project.open', title: '打开项目工作目录', scope: 'global', shortcut: 'Ctrl+O', handlerId: 'desktop.pickWorkspace' },
  { id: 'task.new', title: '新建任务', scope: 'project', shortcut: 'Ctrl+N', handlerId: 'layout.newTask' },
  { id: 'terminal.focus', title: '打开终端 Runtime', scope: 'terminal', handlerId: 'layout.runtime', enabled: true },
  { id: 'file.search', title: '搜索项目文件', scope: 'project', enabled: false, unavailableReason: 'unavailable: app-server does not expose project-wide file search' },
];

export function CommandCenterRuntimeSurface() {
  const cwd = useAppStore((state) => state.selectedProjectCwd); const threadId = useAppStore((state) => state.activeThreadId); const setCwd = useAppStore((state) => state.setSelectedProjectCwd); const setThread = useAppStore((state) => state.setActiveThread); const setPanel = useAppStore((state) => state.setActivePanel); const [open, setOpen] = useState(false);
  const context = useMemo<RuntimeCommandContext>(() => ({ projectCwd: cwd ?? undefined, threadId: threadId ?? undefined }), [cwd, threadId]);
  const controller = useMemo<CommandCenterRuntimeController>(() => ({
    async load(current) { return { commands: COMMANDS.map((command) => command.id === 'task.new' && !current.projectCwd ? { ...command, enabled: false, unavailableReason: 'unavailable: task creation requires a project cwd' } : command), menus: { file: ['project.open', 'task.new'], edit: [], view: ['terminal.focus'], help: [] }, context: current, refreshedAt: Date.now() }; },
    async execute(commandId, current) { if (commandId === 'project.open') { const nextCwd = await window.hcode?.pickWorkspace(); if (!nextCwd) throw new Error('unavailable: trusted desktop directory picker is absent or cancelled'); setCwd(nextCwd); return; } if (commandId === 'task.new') { if (!current.projectCwd) throw new Error('unavailable: task creation requires a project cwd'); setThread(null); setPanel('chat'); return; } if (commandId === 'terminal.focus') { useAppStore.getState().setInspectorOpen(true); window.dispatchEvent(new CustomEvent('hcode:inspector-tab', { detail: 'terminal' })); return; } throw new Error(`unavailable: no real handler is registered for ${commandId}`); },
  }), [setCwd, setPanel, setThread]);
  const model = useCommandCenterRuntime(controller, context);
  useEffect(() => { const onKeyDown = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setOpen((value) => !value); } if (event.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', onKeyDown); return () => window.removeEventListener('keydown', onKeyDown); }, []);
  if (!open) return null;
  return <div className="command-center-backdrop" onMouseDown={() => setOpen(false)}><section className="command-center" role="dialog" aria-modal="true" aria-label="Runtime 命令中心" onMouseDown={(event) => event.stopPropagation()}><header className="command-search-field"><strong>Runtime 命令中心</strong><span>{context.projectCwd ?? 'project cwd unavailable'} · {context.threadId ?? 'thread unavailable'}</span><button type="button" onClick={() => setOpen(false)}>ESC</button></header>{model.error ? <div className="command-error"><strong>{model.error.title}</strong><span>{model.error.message}</span></div> : null}<div className="command-results">{model.snapshot?.commands.map((command) => <button type="button" className="command-section" key={command.id} disabled={Boolean(command.unavailableReason) || command.enabled === false || model.busy === command.id} onClick={() => void model.execute(command.id)}><strong>{command.title}</strong><small>{command.unavailableReason ?? `${command.scope} · ${command.shortcut ?? '无快捷键'}`}</small></button>)}</div></section></div>;
}
