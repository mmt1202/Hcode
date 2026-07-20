import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { PRODUCT_PANELS, useAppStore, type ProductPanel } from '@/stores/appStore';
import { getDisplayItems, type DisplayItem } from '@/stores/threadReducer';
import { buildTurnInput } from '@/features/threads/composerInput';
import { ConversationWorkspace, type ComposerSubmit, type ConversationWorkspaceController, type TimelineItem } from '@/features/conversation-workspace';
import { ProjectNavigation, type ProjectNavigationController, type ProjectNavigationTask } from '@/features/project-navigation';
import { SettingsMature, createHcodeSettingsController } from '@/features/settings-mature';
import { ExtensionsCenter, type ExtensionRecord, type ExtensionsCenterController, type ExtensionQuery } from '@/features/extensions-center';
import { WorkspaceToolsInspector, type DiffLine, type WorkspaceDiff, type WorkspaceFileNode, type WorkspaceToolTab, type WorkspaceToolsController } from '@/features/workspace-tools';
import { HarmonyWorkbench, createHarmonyWorkbenchController } from '@/features/harmony-workbench-mature';
import { CommandCenter, useCommandCenter, type CommandCenterController, type CommandCenterItem, type CommandCenterSnapshot } from '@/features/command-center-mature';
import { RuntimeObservabilitySurface } from '@/features/runtime-observability-mature';
import { NavigationHistory } from './NavigationHistory';
import { TaskLifecycleSurface } from './TaskLifecycleSurface';
import { useFeatureRuntime } from './runtimeRequest';

const REASONING = [
  { value: 'low', label: '轻度' },
  { value: 'medium', label: '中等' },
  { value: 'high', label: '高' },
  { value: 'xhigh', label: '极高' },
];
const APPROVALS = [
  { value: 'untrusted', label: '请求批准', description: '编辑外部文件和联网时询问' },
  { value: 'on-request', label: '按需批准', description: '风险操作请求批准' },
  { value: 'never', label: '完全访问', description: '不限制文件和网络访问' },
];

export function MatureProductRail() {
  const activePanel = useAppStore((state) => state.activePanel);
  const setActivePanel = useAppStore((state) => state.setActivePanel);
  const items: ReadonlyArray<readonly [ProductPanel, string, string]> = [
    ['chat', '✦', '任务'], ['hcode', '◈', 'HarmonyOS'], ['extensions', '⌘', '文档'],
    ['automation', '◷', '自动化'], ['mcp', '⌁', 'MCP'], ['bots', '♧', 'Bot'],
    ['scheduler', '◷', '计划'], ['inbox', '▣', '收件箱'], ['review', '✓', '审阅'],
    ['collaboration', '♙', '协作'], ['memory', '◌', '记忆'], ['performance', '◫', '诊断'],
    ['runtime', '◉', 'Runtime'], ['updates', '↑', '更新'], ['app-gallery', '▤', '上架'],
    ['onboarding', '→', '开始'], ['settings', '⚙', '设置'],
  ];
  return <><NavigationHistory /><nav className="hcode-product-rail" aria-label="HCode 功能导航">{items.map(([id, icon, label]) => <button type="button" key={id} data-active={activePanel === id || undefined} onClick={() => { if (id === 'hcode') window.dispatchEvent(new CustomEvent('hcode:harmony-section', { detail: 'harmony' })); setActivePanel(id); }} title={label}><span>{icon}</span><small>{label}</small></button>)}</nav></>;
}

const PANEL_METADATA: Record<Exclude<ProductPanel, 'chat' | 'hcode' | 'extensions' | 'automation' | 'settings'>, { title: string; reason: string }> = {
  mcp: { title: 'MCP 中心', reason: '当前 app-server v2 尚未暴露 MCP 配置读写 API；不会用本地配置或假服务器替代。' },
  bots: { title: 'Bot 中心', reason: '当前 app-server v2 仅提供 Bot 配置读写，未提供频道、队列和会话映射 API。' },
  scheduler: { title: '定时任务', reason: '当前 app-server v2 尚未暴露计划任务和执行历史 API。' },
  inbox: { title: '收件箱', reason: '当前 app-server v2 尚未暴露统一通知收件箱 API。' },
  review: { title: 'Git 审阅', reason: '当前 app-server v2 尚未暴露 Git 状态、Diff 和审阅 API。' },
  collaboration: { title: '协作中心', reason: '当前 app-server v2 尚未暴露协作项目、成员和交接 API。' },
  memory: { title: '记忆中心', reason: '当前 app-server v2 尚未暴露 Memory CRUD API。' },
  performance: { title: '性能中心', reason: '当前 app-server v2 尚未暴露性能采样与设备 API。' },
  runtime: { title: 'Runtime 健康', reason: '当前 app-server v2 尚未暴露 Runtime 诊断与日志 API。' },
  updates: { title: '更新中心', reason: '当前 app-server v2 尚未暴露客户端更新状态和安装 API。' },
  'app-gallery': { title: 'App Gallery', reason: '当前 app-server v2 尚未暴露上架检查、资产和发布 API。' },
  onboarding: { title: '启动向导', reason: '当前 app-server v2 尚未暴露完整的启动检查与 Provider 连通性 API。' },
};

export function RuntimeUnavailableSurface({ panel }: { panel: Exclude<ProductPanel, 'chat' | 'hcode' | 'extensions' | 'automation' | 'settings'> }) {
  if (panel === 'runtime') return <RuntimeObservabilitySurface />;
  const { title, reason } = PANEL_METADATA[panel];
  return <main className="hcode-runtime-wait" aria-live="polite"><strong>{title}暂不可用</strong><p>{reason}</p><p>该入口已接入正式产品导航；待 Runtime 提供对应 v2 方法后会直接启用。</p></main>;
}

function commandSnapshot(items: CommandCenterItem[]): CommandCenterSnapshot {
  const categories = ['command', 'project', 'task', 'skill', 'extension', 'setting', 'harmony'] as const;
  const sections = categories.map((category) => ({ category, items: items.filter((item) => item.category === category) })).filter((section) => section.items.length > 0);
  return {
    sections,
    capabilities: {
      command: { available: true }, project: { available: true }, task: { available: true }, file: { available: false, reason: '文件检索 API 尚未接入' },
      skill: { available: true }, extension: { available: true }, setting: { available: true }, harmony: { available: true },
    },
  };
}

export function MatureCommandCenter() {
  const { methods, isReady } = useAppServer();
  const activeThreadId = useAppStore((state) => state.activeThreadId);
  const selectedProjectCwd = useAppStore((state) => state.selectedProjectCwd);
  const setActivePanel = useAppStore((state) => state.setActivePanel);
  const setActiveThread = useAppStore((state) => state.setActiveThread);
  const { open, setOpen } = useCommandCenter({ disabled: !isReady });
  const controller = useMemo<CommandCenterController>(() => ({
    async load() {
      const pageItems: CommandCenterItem[] = PRODUCT_PANELS.map((panel) => ({ id: `panel:${panel}`, category: panel === 'hcode' ? 'harmony' : panel === 'settings' ? 'setting' : 'command', title: panel === 'chat' ? '任务工作区' : panel === 'hcode' ? 'HarmonyOS 工作台' : panel === 'settings' ? '设置' : PANEL_METADATA[panel as keyof typeof PANEL_METADATA]?.title ?? panel, description: panel === 'chat' ? '打开项目和任务工作区' : undefined, disabled: panel in PANEL_METADATA, unavailableReason: PANEL_METADATA[panel as keyof typeof PANEL_METADATA]?.reason }));
      const projectItems: CommandCenterItem[] = selectedProjectCwd ? [{ id: 'project:current', category: 'project', title: '当前项目', subtitle: selectedProjectCwd, description: '切换到该项目的任务工作区' }] : [];
      const newTaskItem: CommandCenterItem = { id: 'command:new-task', category: 'command', title: '新建任务', subtitle: selectedProjectCwd ?? '未选择项目', disabled: !methods || !selectedProjectCwd, unavailableReason: !selectedProjectCwd ? '请先打开项目' : !methods ? 'HCode Runtime 尚未就绪' : undefined };
      const taskItems: CommandCenterItem[] = Array.from(useAppStore.getState().threads.values()).filter((thread) => !thread.ephemeral && Boolean(thread.name?.trim() || thread.preview.trim())).map((thread) => ({ id: `task:${thread.id}`, category: 'task', title: thread.name?.trim() || thread.preview.trim(), subtitle: thread.cwd ?? undefined, keywords: [thread.id, thread.preview ?? ''] }));
      return commandSnapshot([newTaskItem, ...pageItems, ...projectItems, ...taskItems]);
    },
    async search(query) {
      const snapshot = await this.load({});
      const needle = query.toLocaleLowerCase();
      return { ...snapshot, sections: snapshot.sections.map((section) => ({ ...section, items: section.items.filter((item) => `${item.title} ${item.subtitle ?? ''} ${item.description ?? ''} ${(item.keywords ?? []).join(' ')}`.toLocaleLowerCase().includes(needle)) })) };
    },
    async execute(item) {
      if (item.id.startsWith('panel:')) { setActivePanel(item.id.slice(6) as ProductPanel); return; }
      if (item.id === 'project:current') { setActivePanel('chat'); return; }
      if (item.id === 'command:new-task') {
        if (!methods || !selectedProjectCwd) throw new Error('请选择项目并连接 HCode Runtime 后再新建任务');
        const response = await methods.threadStart({ cwd: selectedProjectCwd, model: null, approvalPolicy: null });
        setActiveThread(response.thread.id); setActivePanel('chat'); return;
      }
      if (item.id.startsWith('task:')) {
        if (!methods) throw new Error('HCode Runtime 尚未就绪');
        const response = await methods.threadResume({ threadId: item.id.slice(5) });
        setActiveThread(response.thread.id); setActivePanel('chat');
      }
    },
  }), [methods, selectedProjectCwd, setActivePanel, setActiveThread]);
  return <CommandCenter open={open} controller={controller} context={{ projectId: selectedProjectCwd ?? undefined, taskId: activeThreadId ?? undefined, workspaceRoot: selectedProjectCwd ?? undefined }} onOpenChange={setOpen} />;
}

function timelineItem(item: DisplayItem): TimelineItem | null {
  const status = item.commandStatus === 'inProgress' ? 'running' : item.commandStatus === 'failed' ? 'failed' : 'completed';
  switch (item.type) {
    case 'userMessage': return { id: item.id, type: 'user', text: item.text ?? '' };
    case 'agentMessage': return { id: item.id, type: 'assistant', markdown: item.markdown ?? '', streaming: item.isStreaming };
    case 'reasoning': return { id: item.id, type: 'reasoning', content: [...(item.summary ?? []), ...(item.reasoningContent ?? [])].join('\n'), streaming: item.isStreaming };
    case 'commandExecution': return { id: item.id, type: 'command', command: item.command ?? '', output: item.output, exitCode: item.exitCode ?? undefined, status };
    case 'fileChange': return { id: item.id, type: 'fileChange', changes: (item.changes ?? []).map((change, index) => {
      const value = change as { path?: string; type?: string };
      return { path: value.path ?? `change-${index + 1}`, kind: value.type === 'delete' ? 'delete' : value.type === 'add' ? 'add' : 'modify' };
    }) };
    case 'mcpTool': return { id: item.id, type: 'tool', name: `${item.server ?? 'MCP'} / ${item.tool ?? 'tool'}`, input: JSON.stringify(item.toolArguments ?? {}, null, 2), status };
    case 'approval': return item.approval ? { id: item.id, type: 'approval', request: { id: item.approval.requestId, title: item.approval.type === 'fileChange' ? '文件修改请求' : '命令执行请求', details: JSON.stringify(item.approval.payload, null, 2), allowSession: true } } : null;
    case 'warning': return { id: item.id, type: 'notice', tone: 'warning', text: item.message ?? '' };
    default: return null;
  }
}

function useProjectController(): ProjectNavigationController {
  const { methods } = useAppServer();
  const setActiveThread = useAppStore((state) => state.setActiveThread);
  const setSelectedProjectCwd = useAppStore((state) => state.setSelectedProjectCwd);
  return useMemo(() => ({
    async createTask(cwd) {
      setSelectedProjectCwd(cwd);
      setActiveThread(null);
    },
    async openProject() {
      const cwd = await window.hcode?.pickWorkspace();
      if (cwd) setSelectedProjectCwd(cwd);
    },
    async selectTask(taskId) {
      if (!methods) return;
      const response = await methods.threadResume({ threadId: taskId });
      setActiveThread(response.thread.id);
    },
    async renameTask(taskId, name) { await methods?.threadSetName({ threadId: taskId, name }); },
    async archiveTask(taskId) { await methods?.threadArchive({ threadId: taskId }); },
    async restoreTask(taskId) { await methods?.threadUnarchive({ threadId: taskId }); },
    setTaskPinned(taskId, pinned) { localStorage.setItem(`hcode.task.pinned.${taskId}`, String(pinned)); },
  }), [methods, setActiveThread, setSelectedProjectCwd]);
}

export function MatureProjectNavigation() {
  const threads = useAppStore((state) => state.threads);
  const activeThreadId = useAppStore((state) => state.activeThreadId);
  const selectedProjectCwd = useAppStore((state) => state.selectedProjectCwd);
  const controller = useProjectController();
  const tasks = useMemo<ProjectNavigationTask[]>(() => Array.from(threads.values()).map((thread) => ({
    id: thread.id, cwd: thread.cwd, title: thread.name, preview: thread.preview, updatedAt: thread.updatedAt,
    materialized: !thread.ephemeral && Boolean(thread.preview || thread.name), status: thread.status.type === 'active' ? 'working' : 'idle',
    pinned: localStorage.getItem(`hcode.task.pinned.${thread.id}`) === 'true', archived: false,
  })), [threads]);
  return <ProjectNavigation tasks={tasks} activeTaskId={activeThreadId} selectedProjectCwd={selectedProjectCwd} controller={controller} />;
}

export function MatureConversation() {
  const { methods, isReady } = useAppServer();
  const store = useAppStore();
  const [skills, setSkills] = useState<Array<{ value: string; label: string; description?: string; path?: string }>>([]);
  const activeThread = store.activeThreadId ? store.threads.get(store.activeThreadId) : undefined;
  const turns = store.activeThreadId ? store.turnsByThread.get(store.activeThreadId) : undefined;
  const activeTurn = turns ? Array.from(turns.values()).find((turn) => turn.status === 'inProgress') : undefined;
  const items = useMemo(() => store.activeThreadId ? getDisplayItems(store.activeThreadId, store).map(timelineItem).filter((item): item is TimelineItem => item !== null) : [], [store]);
  useEffect(() => {
    if (!methods) return;
    void methods.skillsList({ cwds: store.selectedProjectCwd ? [store.selectedProjectCwd] : [] }).then((response) => setSkills(response.data.flatMap((entry) => entry.skills.filter((skill) => skill.enabled).map((skill) => ({ value: skill.path, label: skill.name, description: skill.description, path: skill.path }))))).catch(() => setSkills([]));
  }, [methods, store.selectedProjectCwd]);
  const submit = useCallback(async (input: ComposerSubmit, steer: boolean) => {
    if (!methods) return;
    const turnInput = buildTurnInput(input.text, input.attachments.map((file) => file.path), skills.filter((skill) => input.selection.skillIds.includes(skill.value)).map((skill) => ({ name: skill.label, path: skill.path ?? skill.value })));
    let threadId = activeThread?.id;
    if (!threadId) {
      const response = await methods.threadStart({ cwd: store.selectedProjectCwd, model: input.selection.model || null, approvalPolicy: input.selection.approvalMode || null });
      threadId = response.thread.id; store.setActiveThread(threadId);
    }
    if (steer && activeTurn) await methods.turnSteer({ threadId, expectedTurnId: activeTurn.id, input: turnInput });
    else await methods.turnStart({ threadId, input: turnInput, model: input.selection.model || null, approvalPolicy: input.selection.approvalMode || null, effort: input.selection.reasoningEffort || null });
  }, [methods, skills, activeThread, activeTurn, store.selectedProjectCwd, store.setActiveThread]);
  const controller = useMemo<ConversationWorkspaceController>(() => ({
    send: (input) => submit(input, false), steer: (input) => submit(input, true),
    async stop() { if (methods && activeThread && activeTurn) await methods.turnInterrupt({ threadId: activeThread.id, turnId: activeTurn.id }); },
    async pickFiles() { return (await window.hcode?.pickAttachments() ?? []).map((path) => ({ id: path, path, name: path.split(/[\\/]/).at(-1) ?? path, kind: /\.(png|jpe?g|gif|webp)$/i.test(path) ? 'image' : 'file' })); },
    resolveApproval(requestId, decision) { store.pendingApprovals.get(requestId)?.resolve(decision); },
  }), [submit, methods, activeThread, activeTurn, store.pendingApprovals]);
  const models = store.models.map((model) => ({ value: model.id, label: model.displayName, description: model.description }));
  const defaultModel = store.models.find((model) => model.isDefault)?.id ?? models[0]?.value ?? '';
  return <><ConversationWorkspace items={items} controller={controller} models={models} reasoningEfforts={REASONING} approvalModes={APPROVALS} skills={skills} initialSelection={{ model: defaultModel, reasoningEffort: 'medium', approvalMode: 'on-request', skillIds: [] }} isRunning={Boolean(activeTurn)} disabled={!isReady} emptyState={<div className="hcode-empty-workspace"><strong>我们该构建什么？</strong><p>打开一个项目，然后描述你想完成的工作。</p></div>} /><TaskLifecycleSurface /></>;
}

export function MatureSettings() {
  const { methods } = useAppServer();
  const setActivePanel = useAppStore((state) => state.setActivePanel);
  const controller = useMemo(() => methods ? createHcodeSettingsController(methods) : null, [methods]);
  return controller ? <SettingsMature controller={controller} onClose={() => setActivePanel('chat')} /> : <div className="hcode-runtime-wait">正在连接 HCode Runtime…</div>;
}

function unsupported(feature: string): never {
  throw new Error(`${feature} 尚未由当前 HCode app-server 暴露，客户端不会用本地假数据替代。`);
}

export function MatureExtensions({ initialKind, initialSection }: { initialKind?: 'mcp' | 'skill' | 'plugin' | 'memory'; initialSection?: 'mcp' | 'skill' | 'plugin' | 'memory' | 'knowledge' | 'docs' | 'access' | 'audit' } = {}) {
  const { methods } = useAppServer();
  const { request } = useFeatureRuntime();
  const selectedProjectCwd = useAppStore((state) => state.selectedProjectCwd);
  const setActivePanel = useAppStore((state) => state.setActivePanel);
  const controller = useMemo<ExtensionsCenterController | null>(() => methods ? {
    async list(query?: ExtensionQuery) {
      const records: ExtensionRecord[] = [];
      if (!query?.kind || query.kind === 'skill') {
        const response = await methods.skillsList({ cwds: selectedProjectCwd ? [selectedProjectCwd] : [] });
        records.push(...response.data.flatMap((entry) => entry.skills.map((skill) => ({
          id: `skill:${skill.path}`, kind: 'skill' as const, name: skill.name, description: skill.description,
          source: skill.scope === 'system' ? 'builtin' as const : skill.scope === 'repo' ? 'workspace' as const : 'installed' as const,
          status: skill.enabled ? 'enabled' as const : 'disabled' as const, installed: true, location: skill.path,
          metadata: { scope: String(skill.scope), cwd: entry.cwd },
        }))));
      }
      if (!query?.kind || query.kind === 'plugin') {
        const response = await methods.pluginList({});
        records.push(...response.marketplaces.flatMap((marketplace) => marketplace.plugins.map((plugin) => ({
          id: `plugin:${plugin.id}`, kind: 'plugin' as const, name: plugin.name,
          description: plugin.interface?.shortDescription ?? plugin.interface?.longDescription ?? (plugin.keywords.join(' · ') || 'Codex Plugin'),
          version: plugin.localVersion ?? plugin.version ?? undefined, source: plugin.installed ? 'installed' as const : 'marketplace' as const,
          status: plugin.enabled ? 'enabled' as const : 'disabled' as const, installed: plugin.installed,
          metadata: { marketplace: marketplace.name, pluginId: plugin.id },
        }))));
      }
      if (!query?.kind || query.kind === 'mcp') {
        const response = await request('mcpServerStatus/list', { limit: 100, detail: 'full', threadId: null }) as { data: Array<{ name: string; serverInfo: { name?: string; version?: string } | null; tools: Record<string, { name?: string; description?: string }> ; authStatus: 'unsupported' | 'notLoggedIn' | 'bearerToken' | 'oAuth' }> };
        records.push(...response.data.map((server) => ({
          id: `mcp:${server.name}`, kind: 'mcp' as const, name: server.serverInfo?.name ?? server.name,
          description: `Runtime 已报告 ${Object.keys(server.tools).length} 个工具`, version: server.serverInfo?.version,
          source: 'installed' as const, installed: true,
          status: server.authStatus === 'notLoggedIn' ? 'auth-required' as const : 'enabled' as const,
          oauthProvider: server.authStatus === 'oAuth' || server.authStatus === 'notLoggedIn' ? server.name : undefined,
          capabilities: Object.entries(server.tools).map(([id, tool]) => ({ id, name: tool.name ?? id, description: tool.description })),
          metadata: { authStatus: server.authStatus, inventory: 'app-server:mcpServerStatus/list' },
        })));
      }
      const search = query?.search?.toLocaleLowerCase();
      return records.filter((record) => (!query?.kind || record.kind === query.kind) && (!search || `${record.name} ${record.description}`.toLocaleLowerCase().includes(search)));
    },
    async get(id) { const record = (await this.list()).find((item) => item.id === id); return record ?? unsupported('扩展详情'); },
    async install(input) {
      if (input.kind !== 'plugin') unsupported(`${input.kind} 安装`);
      await methods.pluginInstall({ pluginName: input.name ?? input.source, remoteMarketplaceName: input.source || null });
      return (await this.list({ kind: 'plugin' })).find((item) => item.name === (input.name ?? input.source)) ?? unsupported('插件安装结果');
    },
    async uninstall(id) { if (!id.startsWith('plugin:')) unsupported('该扩展卸载'); await methods.pluginUninstall({ pluginId: id.slice(7) }); },
    async setEnabled(id, enabled) {
      if (!id.startsWith('skill:')) unsupported('插件启停');
      await methods.skillsConfigWrite({ path: id.slice(6), enabled });
      return this.get(id);
    },
    async retry(id) { return this.get(id); },
    async startOAuth(id) {
      if (!id.startsWith('mcp:')) return unsupported('扩展 OAuth');
      const name = id.slice(4);
      const response = await request('mcpServer/oauth/login', { name, threadId: null, scopes: null, timeoutSecs: null }) as { authorizationUrl: string };
      window.open(response.authorizationUrl, '_blank', 'noopener');
      return this.get(id);
    },
    async listMemories() { return unsupported('Memory 管理'); },
    async saveMemory() { return unsupported('Memory 保存'); },
    async deleteMemory() { return unsupported('Memory 删除'); },
    async setMemoryEnabled() { return unsupported('Memory 启停'); },
    async getComposerSkillSelection() { return JSON.parse(localStorage.getItem('hcode.composer.skills') ?? '[]') as string[]; },
    async setComposerSkillSelection(skillIds) { localStorage.setItem('hcode.composer.skills', JSON.stringify(skillIds)); },
    async loadOperations() {
      return {
        capabilities: {
          knowledgeCitations: { available: false, reason: '当前 app-server 未提供知识引用读取 API。' },
          docsStatus: { available: false, reason: '需要 Runtime 提供 Docs indexJson 配置后才能读取索引摘要。' },
          docsUpdate: { available: false, reason: '当前 app-server 未提供 Docs 同步 API。' },
          controlCapabilities: { available: false, reason: '当前 app-server 未提供 Browser/Computer Use 能力清单 API。' },
          controlConfigure: { available: false, reason: '当前 app-server 未提供控制能力配置 API。' },
          controlPermission: { available: false, reason: '当前 app-server 未提供控制权限申请 API。' },
          audit: { available: false, reason: '当前 app-server 未提供扩展审计 API。' },
        }, citations: [], docsSources: [], controlCapabilities: [], auditEvents: [],
      };
    },
  } : null, [methods, request, selectedProjectCwd]);
  return controller ? <ExtensionsCenter controller={controller} initialKind={initialKind} initialSection={initialSection} onClose={() => setActivePanel('chat')} onOpenExternal={(url) => window.open(url, '_blank', 'noopener')} /> : <div className="hcode-runtime-wait">正在连接 HCode Runtime…</div>;
}

function joinPath(parent: string, child: string) {
  return `${parent.replace(/[\\/]$/, '')}${parent.includes('\\') ? '\\' : '/'}${child}`;
}

function parseDiff(diff: string): WorkspaceDiff[] {
  if (!diff.trim()) return [];
  const lines: DiffLine[] = diff.split('\n').map((content) => ({
    kind: content.startsWith('+') && !content.startsWith('+++') ? 'addition' : content.startsWith('-') && !content.startsWith('---') ? 'deletion' : content.startsWith('@@') || content.startsWith('diff ') ? 'meta' : 'context',
    content,
  }));
  return [{ id: 'active-turn-diff', status: 'modified', additions: lines.filter((line) => line.kind === 'addition').length, deletions: lines.filter((line) => line.kind === 'deletion').length, hunks: [{ header: '当前任务变更', lines }] }];
}

export function MatureWorkspaceInspector() {
  const visible = useAppStore((state) => state.inspectorOpen);
  const setVisible = useAppStore((state) => state.setInspectorOpen);
  const cwd = useAppStore((state) => state.selectedProjectCwd);
  const activeThreadId = useAppStore((state) => state.activeThreadId);
  const turns = useAppStore((state) => activeThreadId ? state.turnsByThread.get(activeThreadId) : undefined);
  const diffs = useAppStore((state) => state.diffByTurn);
  const threadItems = useAppStore((state) => activeThreadId ? state.itemsByThread.get(activeThreadId) : undefined);
  const commandOutput = useAppStore((state) => state.commandOutputBuffer);
  const { methods } = useAppServer();
  const [activeTab, setActiveTab] = useState<WorkspaceToolTab>('files');
  const [files, setFiles] = useState<WorkspaceFileNode[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [activeTerminalId, setActiveTerminalId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ path: string | null; kind: 'text' | null; status: 'idle' | 'loading' | 'ready' | 'error'; content?: string; error?: string }>({ path: null, kind: null, status: 'idle' });
  const latestTurn = turns ? Array.from(turns.values()).sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))[0] : undefined;
  const changes = useMemo(() => parseDiff(latestTurn ? diffs.get(latestTurn.id) ?? '' : ''), [latestTurn, diffs]);
  const terminals = useMemo(() => Array.from(threadItems?.values() ?? []).filter((item) => item.type === 'commandExecution').map((item) => ({
    id: item.processId ?? item.id, title: item.command.split(/\s+/)[0] || '终端', command: item.command, cwd: item.cwd,
    status: item.status === 'inProgress' ? 'running' as const : item.status === 'failed' ? 'failed' as const : 'completed' as const,
    output: commandOutput.get(item.id) ?? item.aggregatedOutput ?? '', exitCode: item.exitCode ?? undefined,
  })), [threadItems, commandOutput]);
  const loadRoot = useCallback(async () => {
    if (!methods || !cwd) return setFiles([]);
    const response = await methods.fsReadDirectory({ path: cwd });
    setFiles(response.entries.map((entry) => ({ path: joinPath(cwd, entry.fileName), name: entry.fileName, kind: entry.isDirectory ? 'directory' : 'file' })));
  }, [methods, cwd]);
  useEffect(() => { void loadRoot(); }, [loadRoot]);
  const controller = useMemo<WorkspaceToolsController>(() => ({
    setActiveTab,
    async toggleDirectory(path, isExpanded) {
      setExpanded((current) => { const next = new Set(current); isExpanded ? next.add(path) : next.delete(path); return next; });
      if (!isExpanded || !methods) return;
      const response = await methods.fsReadDirectory({ path });
      const children = response.entries.map((entry) => ({ path: joinPath(path, entry.fileName), name: entry.fileName, kind: entry.isDirectory ? 'directory' as const : 'file' as const }));
      const attach = (nodes: WorkspaceFileNode[]): WorkspaceFileNode[] => nodes.map((node) => node.path === path ? { ...node, children } : node.children ? { ...node, children: attach(node.children) } : node);
      setFiles(attach);
    },
    async selectFile(path) {
      if (!methods) return;
      setSelectedPath(path); setActiveTab('preview'); setPreview({ path, kind: 'text', status: 'loading' });
      try {
        const response = await methods.fsReadFile({ path });
        const bytes = Uint8Array.from(atob(response.dataBase64), (char) => char.charCodeAt(0));
        setPreview({ path, kind: 'text', status: 'ready', content: new TextDecoder().decode(bytes) });
      } catch (error) { setPreview({ path, kind: 'text', status: 'error', error: error instanceof Error ? error.message : String(error) }); }
    },
    refreshFiles: loadRoot,
    selectChange() { setActiveTab('changes'); },
    selectTerminal: setActiveTerminalId,
    async abortTerminal(id) { await methods?.commandExecTerminate({ processId: id }); },
    refreshPreview() { if (selectedPath) void this.selectFile(selectedPath); },
  }), [methods, loadRoot, selectedPath]);
  if (!visible) return <button className="workspace-tools-collapsed" type="button" onClick={() => setVisible(true)} aria-label="打开工作区工具">‹</button>;
  return <WorkspaceToolsInspector state={{ workspacePath: cwd, activeTab, files, expandedPaths: expanded, selectedPath, fileTreeStatus: 'ready', changes, selectedChangeId: changes[0]?.id ?? null, preview, terminals, activeTerminalId: activeTerminalId ?? terminals[0]?.id ?? null, inspectorHeader: <div className="workspace-tools-title"><strong>工作区</strong><button type="button" onClick={() => setVisible(false)}>›</button></div> }} controller={controller} />;
}

export function MatureHarmonyWorkbench() {
  const { methods } = useAppServer();
  const workspaceRoot = useAppStore((state) => state.selectedProjectCwd);
  const controller = useMemo(() => methods ? createHarmonyWorkbenchController(methods) : null, [methods]);
  return controller ? <HarmonyWorkbench controller={controller} workspaceRoot={workspaceRoot} /> : <div className="hcode-runtime-wait">正在连接 HCode Runtime…</div>;
}
