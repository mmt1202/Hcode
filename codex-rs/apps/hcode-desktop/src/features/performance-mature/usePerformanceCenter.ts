import { useCallback, useEffect, useRef, useState } from 'react';
import type { PerformanceCenterController, PerformanceSnapshot, SamplingSessionDetail } from './types';

export function usePerformanceCenter(controller: PerformanceCenterController, initialSessionId?: string) {
  const [snapshot, setSnapshot] = useState<PerformanceSnapshot | null>(null);
  const [detail, setDetail] = useState<SamplingSessionDetail | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | undefined>(initialSessionId);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const detailRequest = useRef(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError(null);
    try {
      const value = await controller.load(signal);
      setSnapshot(value);
      setSelectedSessionId((current) => current && value.sessions.some((session) => session.id === current) ? current : value.activeSessionId || value.sessions[0]?.id);
    } catch (cause) { if (!signal?.aborted) setError(messageOf(cause, '无法读取性能分析状态。')); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [controller]);

  useEffect(() => { const abort = new AbortController(); void load(abort.signal); return () => abort.abort(); }, [load]);
  useEffect(() => controller.subscribe?.((value) => {
    setSnapshot(value);
    setSelectedSessionId((current) => current || value.activeSessionId || value.sessions[0]?.id);
  }), [controller]);

  useEffect(() => {
    if (!selectedSessionId || !snapshot?.capabilities.sessionDetails.available || !controller.loadSession) { setDetail(null); return; }
    const requestId = ++detailRequest.current;
    const abort = new AbortController();
    setDetailLoading(true); setError(null);
    void controller.loadSession(selectedSessionId, abort.signal).then((value) => {
      if (requestId === detailRequest.current && !abort.signal.aborted) setDetail(value);
    }).catch((cause) => { if (!abort.signal.aborted) setError(messageOf(cause, '无法读取采样详情。')); }).finally(() => {
      if (requestId === detailRequest.current && !abort.signal.aborted) setDetailLoading(false);
    });
    return () => abort.abort();
  }, [controller, selectedSessionId, snapshot?.capabilities.sessionDetails.available]);

  useEffect(() => {
    if (!selectedSessionId || !snapshot?.capabilities.liveStream.available || !controller.subscribeSession) return;
    return controller.subscribeSession(selectedSessionId, setDetail);
  }, [controller, selectedSessionId, snapshot?.capabilities.liveStream.available]);

  const mutate = useCallback(async <T,>(key: string, operation: () => Promise<T>, apply?: (value: T) => void) => {
    setBusy(key); setError(null);
    try { const value = await operation(); apply?.(value); return value; }
    catch (cause) { setError(messageOf(cause, 'Runtime 未能完成性能分析操作。')); return null; }
    finally { setBusy(null); }
  }, []);

  return { snapshot, setSnapshot, detail, selectedSessionId, setSelectedSessionId, loading, detailLoading, busy, error, setError, load, mutate };
}

function messageOf(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message.trim() ? cause.message : fallback;
}
