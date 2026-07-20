import { useMemo } from 'react';
import { WorkspaceWorkbenchMature, type WorkspaceWorkbenchController } from '@/features/workspace-workbench-mature';
import { HarmonyRuntimeWorkbench, createHarmonyRuntimeController } from '@/features/harmony-runtime-mature';
import { ProviderRuntimePanel } from '@/features/provider-runtime-mature';
import { CollaborationRuntimeMature, createCollaborationRuntimeController } from '@/features/collaboration-runtime-mature';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import { useFeatureRuntime } from './runtimeRequest';

const unavailable = (reason: string) => ({ available: false, reason });

export function WorkspaceWorkbenchSurface() {
  const { methods } = useAppServer();
  const threadId = useAppStore((state) => state.activeThreadId);
  const controller = useMemo<WorkspaceWorkbenchController>(() => ({
    async load(id) {
      const state = useAppStore.getState(); const thread = state.threads.get(id); const items = Array.from(state.itemsByThread.get(id)?.values() ?? []);
      const files = methods && thread?.cwd ? (await methods.fsReadDirectory({ path: thread.cwd })).entries.map((entry) => ({ path: `${thread.cwd.replace(/[\\/]$/, '')}${thread.cwd.includes('\\') ? '\\' : '/'}${entry.fileName}`, name: entry.fileName, kind: entry.isDirectory ? 'directory' as const : 'file' as const })) : [];
      return { threadId: id, workspacePath: thread?.cwd, files, patches: [], terminals: items.filter((item) => item.type === 'commandExecution').map((item) => ({ id: item.processId ?? item.id, itemId: item.id, turnId: '', title: item.command, command: item.command, cwd: item.cwd, state: item.status === 'inProgress' ? 'running' as const : item.status === 'failed' ? 'failed' as const : 'completed' as const, output: state.commandOutputBuffer.get(item.id) ?? item.aggregatedOutput ?? '', exitCode: item.exitCode ?? undefined })), approvals: [], previewCandidates: [], capabilities: { files: { available: Boolean(methods && thread?.cwd), reason: thread?.cwd ? undefined : '请选择项目后读取文件。' }, fileContent: { available: Boolean(methods) }, fileReferences: unavailable('当前 app-server 未提供任务文件引用写入 API。'), plan: unavailable('当前 Runtime 未提供结构化计划读取 API。'), patches: unavailable('当前 Runtime 未提供按文件结构化 Patch API。'), terminal: { available: true }, terminalInput: { available: Boolean(methods) }, terminate: { available: Boolean(methods) }, approvals: unavailable('审批保留在现有任务时间线，当前 workbench 不复制审批队列。'), preview: unavailable('当前 Runtime 未提供预览候选 API。'), hcode: unavailable('请使用 Harmony Runtime 工作台。'), inspector: { available: true } }, refreshedAt: Date.now() };
    },
    async readDirectory(_id, path) { if (!methods) throw new Error('HCode Runtime 尚未就绪'); const response = await methods.fsReadDirectory({ path }); return response.entries.map((entry) => ({ path: `${path.replace(/[\\/]$/, '')}${path.includes('\\') ? '\\' : '/'}${entry.fileName}`, name: entry.fileName, kind: entry.isDirectory ? 'directory' as const : 'file' as const })); },
    async readFile(_id, path) { if (!methods) throw new Error('HCode Runtime 尚未就绪'); const response = await methods.fsReadFile({ path }); const bytes = Uint8Array.from(atob(response.dataBase64), (byte) => byte.charCodeAt(0)); return { path, kind: 'text', content: new TextDecoder().decode(bytes) }; },
    async writeTerminal(_id, processId, data) { if (!methods) throw new Error('HCode Runtime 尚未就绪'); await methods.commandExecWrite({ processId, deltaBase64: btoa(data), closeStdin: false }); },
    async terminateTerminal(_id, processId) { if (!methods) throw new Error('HCode Runtime 尚未就绪'); await methods.commandExecTerminate({ processId }); },
  }), [methods]);
  return threadId ? <WorkspaceWorkbenchMature controller={controller} threadId={threadId} /> : <aside className="hcode-runtime-wait">选择已物化任务后打开工作区。</aside>;
}

export function HarmonyRuntimeSurface() {
  const { methods } = useAppServer(); const workspaceRoot = useAppStore((state) => state.selectedProjectCwd);
  const controller = useMemo(() => methods ? createHarmonyRuntimeController(methods) : null, [methods]);
  return controller ? <HarmonyRuntimeWorkbench controller={controller} workspaceRoot={workspaceRoot} /> : <div className="hcode-runtime-wait">HCode Runtime 尚未就绪。</div>;
}

export function ProviderRuntimeSurface() { const { request } = useFeatureRuntime(); return <ProviderRuntimePanel request={(method, params) => request(method, params)} />; }

export function CollaborationRuntimeSurface() {
  const { methods } = useAppServer(); const { request } = useFeatureRuntime(); const setActiveThread = useAppStore((state) => state.setActiveThread);
  const controller = useMemo(() => createCollaborationRuntimeController({
    request: (method, params) => request(method, params),
    identity: { teamId: '', actorId: '' },
    async resumeThread(threadId) { if (!methods) throw new Error('unavailable: thread/resume 未连接'); const response = await methods.threadResume({ threadId }); setActiveThread(response.thread.id); },
  }), [methods, request, setActiveThread]);
  return <CollaborationRuntimeMature controller={controller} />;
}
