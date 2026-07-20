import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ControlCapabilityKind,
  ExtensionOperationsCapability,
  ExtensionOperationsSnapshot,
  ExtensionsCenterController,
  RuntimeCapabilityAvailability,
} from './types';

const unavailable = (reason: string): RuntimeCapabilityAvailability => ({ available: false, reason });
const capabilityNames: ExtensionOperationsCapability[] = [
  'knowledgeCitations', 'docsStatus', 'docsUpdate', 'controlCapabilities',
  'controlConfigure', 'controlPermission', 'audit',
];

const emptySnapshot = (reason: string): ExtensionOperationsSnapshot => ({
  capabilities: Object.fromEntries(capabilityNames.map((name) => [name, unavailable(reason)])) as ExtensionOperationsSnapshot['capabilities'],
  citations: [],
  docsSources: [],
  controlCapabilities: [],
  auditEvents: [],
});

const normalizeSnapshot = (
  controller: ExtensionsCenterController,
  snapshot: ExtensionOperationsSnapshot,
): ExtensionOperationsSnapshot => {
  const fallback = emptySnapshot('Runtime 未报告此能力');
  const capabilities = { ...fallback.capabilities, ...snapshot.capabilities };
  if (!controller.updateDocsSource) capabilities.docsUpdate = unavailable('当前 Runtime 未提供 Docs 增量更新 API');
  if (!controller.setControlCapabilityEnabled) capabilities.controlConfigure = unavailable('当前 Runtime 未提供控制能力配置 API');
  if (!controller.requestControlPermission) capabilities.controlPermission = unavailable('当前 Runtime 未提供系统权限申请 API');
  return {
    ...snapshot,
    capabilities,
    citations: snapshot.citations ?? [],
    docsSources: snapshot.docsSources ?? [],
    controlCapabilities: snapshot.controlCapabilities ?? [],
    auditEvents: snapshot.auditEvents ?? [],
  };
};

const message = (reason: unknown) => reason instanceof Error ? reason.message : String(reason);

export function useExtensionOperations(controller: ExtensionsCenterController, enabled = true) {
  const [snapshot, setSnapshot] = useState<ExtensionOperationsSnapshot>(() => emptySnapshot('当前 Runtime 未提供扩展运营接口'));
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string>();
  const [error, setError] = useState<string>();
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    setError(undefined);
    if (!enabled) {
      setLoading(false);
      return;
    }
    if (!controller.loadOperations) {
      setSnapshot(emptySnapshot('当前 Runtime 未提供扩展运营接口'));
      setLoading(false);
      return;
    }
    const abort = new AbortController();
    setLoading(true);
    try {
      const next = await controller.loadOperations(abort.signal);
      if (current === request.current) setSnapshot(normalizeSnapshot(controller, next));
    } catch (reason) {
      if (current === request.current && !abort.signal.aborted) setError(message(reason));
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [controller, enabled]);

  useEffect(() => { void refresh(); return () => { request.current += 1; }; }, [refresh]);

  const run = useCallback(async (id: string, action: () => Promise<unknown>) => {
    setBusyId(id);
    setError(undefined);
    try { await action(); await refresh(); }
    catch (reason) { setError(message(reason)); }
    finally { setBusyId(undefined); }
  }, [refresh]);

  return {
    snapshot, loading, busyId, error, refresh,
    updateDocs: (id: string) => controller.updateDocsSource && run(`docs:${id}`, () => controller.updateDocsSource!(id)),
    setControlEnabled: (kind: ControlCapabilityKind, enabled: boolean) => controller.setControlCapabilityEnabled && run(`control:${kind}`, () => controller.setControlCapabilityEnabled!(kind, enabled)),
    requestPermission: (kind: ControlCapabilityKind, permissionId: string) => controller.requestControlPermission && run(`permission:${kind}:${permissionId}`, () => controller.requestControlPermission!(kind, permissionId)),
  };
}
