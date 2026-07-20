import { useMemo } from 'react';
import { BotRuntimeMature, createBotRuntimeController } from '@/features/bot-runtime-mature';
import { CodeReviewRuntimePanel } from '@/features/code-review-runtime-mature';
import { NotificationsRuntimeCenter, type NotificationSources } from '@/features/notifications-runtime-mature';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import { useFeatureRuntime } from './runtimeRequest';

const unavailable = (reason: string) => ({ state: 'unavailable' as const, reason });

export function BotRuntimeSurface() {
  const { request } = useFeatureRuntime();
  const controller = useMemo(() => createBotRuntimeController((method, params) => request(method, params)), [request]);
  return <BotRuntimeMature controller={controller} />;
}

export function CodeReviewRuntimeSurface() {
  const { request } = useFeatureRuntime();
  const threadId = useAppStore((state) => state.activeThreadId);
  if (!threadId) return <section className="runtime-capability-unavailable"><span>CODE REVIEW RUNTIME</span><h2>请选择已物化任务</h2><p>unavailable: thread/read 需要真实任务 ID；不会创建空审阅页面。</p></section>;
  return <CodeReviewRuntimePanel threadId={threadId} request={(method, params) => request(method, params)} className="runtime-capability-surface" />;
}

export function NotificationsRuntimeSurface() {
  const { methods } = useAppServer();
  const sources = useMemo<NotificationSources>(() => ({
    approvals: {
      async load() {
        const approvals = Array.from(useAppStore.getState().pendingApprovals.values());
        return { capability: { state: 'available' }, records: approvals.map((approval) => ({ id: approval.requestId, occurredAt: Date.now(), title: approval.type === 'fileChange' ? '文件修改审批' : approval.type === 'permissions' ? '权限审批' : '命令执行审批', detail: '来自当前 app-server server-request；敏感参数不进入通知摘要。', threadId: approval.threadId, approvalType: approval.type, risk: 'unknown' as const })) };
      },
      subscribe(listener) { return useAppStore.subscribe((state, previous) => { if (state.pendingApprovals !== previous.pendingApprovals) listener(); }); },
      async resolve(id, decision) { const approval = useAppStore.getState().pendingApprovals.get(id); if (!approval) return { status: 'unavailable', message: 'unavailable: approval request is no longer pending' }; approval.resolve(decision); return { status: 'resolved' }; },
    },
    automation: { async load() { return { capability: unavailable('unavailable: automation-runtime-mature 未暴露通知事件订阅桥'), records: [] }; } },
    runtimeErrors: {
      async load() { const connection = useAppStore.getState().runtimeConnection; return connection.status === 'error' ? { capability: { state: 'available' as const }, records: [{ id: `runtime:${connection.closeCode ?? 'unknown'}`, occurredAt: Date.now(), title: 'Runtime 连接错误', detail: connection.reason ?? 'Runtime 未提供安全错误摘要', component: 'app-server', code: connection.closeCode == null ? undefined : String(connection.closeCode), severity: 'error' as const }] } : { capability: { state: 'available' as const }, records: [] }; },
      subscribe(listener) { return useAppStore.subscribe((state, previous) => { if (state.runtimeConnection !== previous.runtimeConnection) listener(); }); },
    },
    tasks: {
      async openTask(threadId) { if (!methods) return { status: 'unavailable', message: 'unavailable: thread/resume is not connected' }; const response = await methods.threadResume({ threadId }); useAppStore.getState().setActiveThread(response.thread.id); useAppStore.getState().setActivePanel('chat'); return { status: 'opened' }; },
    },
  }), [methods]);
  return <NotificationsRuntimeCenter sources={sources} className="runtime-capability-surface" />;
}
