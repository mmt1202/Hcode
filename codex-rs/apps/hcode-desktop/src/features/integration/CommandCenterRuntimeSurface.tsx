import { useMemo } from 'react';
import { CommandCenterRuntimeMature, type CommandCenterRuntimeController, type RuntimeCommand, type RuntimeCommandContext } from '@/features/command-center-runtime-mature';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';

const unavailable = (reason: string) => ({ enabled: false, unavailableReason: `unavailable: ${reason}` });

export function CommandCenterRuntimeSurface() {
  const { methods } = useAppServer();
  const cwd = useAppStore((state) => state.selectedProjectCwd);
  const threadId = useAppStore((state) => state.activeThreadId);
  const inspectorOpen = useAppStore((state) => state.inspectorOpen);
  const pendingApprovals = useAppStore((state) => state.pendingApprovals);
  const setCwd = useAppStore((state) => state.setSelectedProjectCwd);
  const setThread = useAppStore((state) => state.setActiveThread);
  const setPanel = useAppStore((state) => state.setActivePanel);
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen);
  const approvalId = pendingApprovals.keys().next().value as string | undefined;
  const context = useMemo<RuntimeCommandContext>(() => ({ projectCwd: cwd ?? undefined, threadId: threadId ?? undefined, approvalId }), [approvalId, cwd, threadId]);

  const controller = useMemo<CommandCenterRuntimeController>(() => ({
    async load(current) {
      const canPickDirectory = Boolean(window.hcode?.pickWorkspace);
      const connected = Boolean(methods);
      const commands: RuntimeCommand[] = [
        { id: 'file.openProject', title: '打开项目…', description: '通过受信任桌面选择器选择工作目录', keywords: ['项目', '目录', 'cwd'], scope: 'global', menu: 'file', shortcut: 'Control+O', handlerId: 'desktop.pickWorkspace', ...(!canPickDirectory ? unavailable('trusted directory picker is not exposed') : {}) },
        { id: 'file.newTask', title: '新建任务', description: '在当前项目调用 app-server thread/start', keywords: ['thread', '任务'], scope: 'project', menu: 'file', shortcut: 'Control+N', handlerId: 'appServer.threadStart', ...(!connected ? unavailable('app-server is not connected') : !current.projectCwd ? unavailable('new task requires a project cwd') : {}) },
        { id: 'file.resumeTask', title: '恢复当前任务', description: '调用 app-server thread/resume', scope: 'task', menu: 'file', handlerId: 'appServer.threadResume', ...(!connected ? unavailable('app-server is not connected') : !current.threadId ? unavailable('no current thread is selected') : {}) },
        { id: 'edit.undo', title: '撤销', scope: 'global', menu: 'edit', ...unavailable('no focused editor undo handler is registered') },
        { id: 'edit.redo', title: '重做', scope: 'global', menu: 'edit', ...unavailable('no focused editor redo handler is registered') },
        { id: 'edit.find', title: '查找', scope: 'global', menu: 'edit', shortcut: 'Control+F', ...unavailable('no focused editor search handler is registered') },
        { id: 'view.toggleInspector', title: inspectorOpen ? '隐藏 Inspector' : '显示 Inspector', description: '切换右侧 Inspector', scope: 'global', menu: 'view', shortcut: 'Control+Shift+I', handlerId: 'layout.toggleInspector' },
        { id: 'view.terminal', title: '打开终端 Inspector', scope: 'terminal', menu: 'view', shortcut: 'Control+`', handlerId: 'layout.openTerminal' },
        { id: 'view.approvals', title: '打开待审批请求', description: approvalId ? `审批 ${approvalId}` : undefined, scope: 'approval', menu: 'view', handlerId: 'layout.openApprovals', ...(!approvalId ? unavailable('no approval request is pending') : {}) },
        { id: 'window.settings', title: '打开设置', scope: 'settings', menu: 'view', shortcut: 'Control+,', handlerId: 'layout.openSettings' },
        { id: 'window.extensions', title: '打开扩展', scope: 'extension', menu: 'view', handlerId: 'layout.openExtensions' },
        { id: 'help.documentation', title: 'HCode 帮助与文档', scope: 'global', menu: 'help', ...unavailable('no trusted help URL or app-server documentation action is exposed') },
        { id: 'help.runtimeStatus', title: 'Runtime 状态', scope: 'global', menu: 'help', handlerId: 'layout.openRuntimeStatus' },
      ];
      return {
        commands,
        menus: {
          file: ['file.openProject', 'file.newTask', 'file.resumeTask'],
          edit: ['edit.undo', 'edit.redo', 'edit.find'],
          view: ['view.toggleInspector', 'view.terminal', 'view.approvals', 'window.settings', 'window.extensions'],
          help: ['help.documentation', 'help.runtimeStatus'],
        },
        context: current,
        refreshedAt: Date.now(),
      };
    },
    async execute(commandId, current) {
      if (commandId === 'file.openProject') {
        const nextCwd = await window.hcode?.pickWorkspace();
        if (!nextCwd) throw new Error('unavailable: directory selection was cancelled or the trusted picker is absent');
        setCwd(nextCwd); setPanel('chat'); return;
      }
      if (commandId === 'file.newTask') {
        if (!methods || !current.projectCwd) throw new Error('unavailable: thread/start requires app-server and a project cwd');
        const response = await methods.threadStart({ cwd: current.projectCwd, model: null, approvalPolicy: null });
        setThread(response.thread.id); setPanel('chat'); return;
      }
      if (commandId === 'file.resumeTask') {
        if (!methods || !current.threadId) throw new Error('unavailable: thread/resume requires app-server and a selected thread');
        const response = await methods.threadResume({ threadId: current.threadId });
        setThread(response.thread.id); setPanel('chat'); return;
      }
      if (commandId === 'view.toggleInspector') { setInspectorOpen(!useAppStore.getState().inspectorOpen); return; }
      if (commandId === 'view.terminal') { setInspectorOpen(true); window.dispatchEvent(new CustomEvent('hcode:inspector-tab', { detail: 'terminal' })); return; }
      if (commandId === 'view.approvals') { if (!current.approvalId) throw new Error('unavailable: no approval request is pending'); setInspectorOpen(true); window.dispatchEvent(new CustomEvent('hcode:inspector-tab', { detail: 'approvals' })); return; }
      if (commandId === 'window.settings') { setPanel('settings'); return; }
      if (commandId === 'window.extensions') { setPanel('extensions'); return; }
      if (commandId === 'help.runtimeStatus') { setPanel('runtime'); return; }
      throw new Error(`unavailable: no real handler is registered for ${commandId}`);
    },
  }), [approvalId, inspectorOpen, methods, setCwd, setInspectorOpen, setPanel, setThread]);

  return <CommandCenterRuntimeMature controller={controller} context={context} />;
}
