import { useCallback, useEffect, useMemo, useState } from 'react';
import { normalizeTaskRuntimeError, taskLifecycleCapabilityReason } from './controller';
import type { TaskLifecycleController, TaskLifecycleOperation, TaskLifecycleSnapshot, TaskRuntimeError } from './types';

export function useTaskLifecycle(controller: TaskLifecycleController, taskId?: string) {
  const [snapshot, setSnapshot] = useState<TaskLifecycleSnapshot>();
  const [operation, setOperation] = useState<TaskLifecycleOperation>();
  const [error, setError] = useState<TaskRuntimeError>();
  const refresh = useCallback(async () => {
    setOperation('loading'); setError(undefined);
    try { setSnapshot(await controller.load(taskId)); } catch (value) { setError(normalizeTaskRuntimeError(value, '读取任务状态失败')); } finally { setOperation(undefined); }
  }, [controller, taskId]);
  useEffect(() => { void refresh(); }, [refresh]);
  const run = useCallback(async <T,>(name: TaskLifecycleOperation, capability: Parameters<typeof taskLifecycleCapabilityReason>[1], action: () => Promise<T>) => {
    const reason = snapshot ? taskLifecycleCapabilityReason(snapshot.capabilities, capability) : undefined;
    if (reason) { setError({ kind: 'runtime', title: '当前操作不可用', message: reason }); return undefined; }
    setOperation(name); setError(undefined);
    try { const result = await action(); await refresh(); return result; } catch (value) { setError(normalizeTaskRuntimeError(value)); return undefined; } finally { setOperation(undefined); }
  }, [refresh, snapshot]);
  return useMemo(() => ({ snapshot, operation, error, setError, refresh, run }), [snapshot, operation, error, refresh, run]);
}
