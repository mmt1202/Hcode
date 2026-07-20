import { useCallback, useEffect, useMemo, useState } from 'react';
import { normalizeWorkbenchError, workbenchCapabilityReason } from './controller';
import type { WorkbenchCapability, WorkbenchOperation, WorkspaceWorkbenchController, WorkspaceWorkbenchSnapshot, WorkbenchRuntimeError } from './types';
export function useWorkspaceWorkbench(controller: WorkspaceWorkbenchController, threadId: string) {
  const [snapshot, setSnapshot] = useState<WorkspaceWorkbenchSnapshot>(); const [operation, setOperation] = useState<WorkbenchOperation>(); const [error, setError] = useState<WorkbenchRuntimeError>();
  const refresh = useCallback(async () => { setOperation('loading'); setError(undefined); try { setSnapshot(await controller.load(threadId)); } catch (value) { setError(normalizeWorkbenchError(value, '读取工作台状态失败')); } finally { setOperation(undefined); } }, [controller, threadId]);
  useEffect(() => { void refresh(); }, [refresh]);
  const run = useCallback(async <T,>(name: WorkbenchOperation, capability: WorkbenchCapability, action: () => Promise<T>) => { const reason = snapshot ? workbenchCapabilityReason(snapshot.capabilities, capability) : undefined; if (reason) { setError({ title: '操作不可用', message: reason }); return undefined; } setOperation(name); setError(undefined); try { const value = await action(); await refresh(); return value; } catch (caught) { setError(normalizeWorkbenchError(caught)); return undefined; } finally { setOperation(undefined); } }, [refresh, snapshot]);
  return useMemo(() => ({ snapshot, operation, error, setError, refresh, run }), [snapshot, operation, error, refresh, run]);
}
