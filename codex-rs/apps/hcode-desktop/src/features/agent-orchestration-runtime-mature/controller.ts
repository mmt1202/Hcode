import type { AgentAvailability, AgentOrchestrationApi, AgentOrchestrationController, AgentOrchestrationSnapshot } from './types';

const unavailable = <T>(reason: string): AgentAvailability<T> => ({ availability: 'unavailable', reason });
const initial = (): AgentOrchestrationSnapshot => ({ tasks: [], approvals: unavailable('unavailable: approval runtime injection is absent'), usage: unavailable('unavailable: usage/cost runtime injection is absent'), events: unavailable('unavailable: thread/subAgent event injection is absent'), hierarchy: unavailable('unavailable: parent-child subtask API is absent'), controls: { create: unavailable('unavailable: no thread creation API was injected'), delegate: unavailable('unavailable: no subAgent delegation API was injected'), stop: unavailable('unavailable: no stop API was injected'), recover: unavailable('unavailable: no recovery API was injected') } });

export function createAgentOrchestrationController(api: AgentOrchestrationApi): AgentOrchestrationController {
  let snapshot = initial(); const listeners = new Set<() => void>(); const notify = () => listeners.forEach((listener) => listener());
  return {
    async refresh() { const listed = await api.threadList(); const [approvals, usage, events] = await Promise.all([api.approvals ? api.approvals().then((value) => ({ availability: 'available' as const, value })) : Promise.resolve(unavailable<never[]>('unavailable: approval runtime injection is absent')), api.usage ? api.usage().then((value) => ({ availability: 'available' as const, value })) : Promise.resolve(unavailable<never[]>('unavailable: usage/cost runtime injection is absent')), api.events ? api.events().then((value) => ({ availability: 'available' as const, value })) : Promise.resolve(unavailable<never[]>('unavailable: thread/subAgent event injection is absent'))]); snapshot = { ...snapshot, tasks: listed.data, approvals, usage, events }; notify(); },
    async inspect(threadId) { const result = await api.threadRead(threadId); snapshot = { ...snapshot, tasks: snapshot.tasks.map((task) => task.id === threadId ? { ...task, ...result.thread } : task) }; notify(); },
    async open(threadId) { if (api.openThread) await api.openThread(threadId); },
    async resume(threadId) { if (!api.resumeThread) return unavailable('unavailable: no continue/recover API was injected'); await api.resumeThread(threadId); await this.inspect(threadId); return { availability: 'available', value: null }; },
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}
