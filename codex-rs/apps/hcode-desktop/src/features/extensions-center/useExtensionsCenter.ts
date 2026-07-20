import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExtensionKind, ExtensionRecord, ExtensionsCenterController, InstallExtensionInput, MemoryEntry, SaveMemoryInput } from './types';

const errorMessage = (reason: unknown) => reason instanceof Error ? reason.message : String(reason);

export function useExtensionsCenter(controller: ExtensionsCenterController, kind: ExtensionKind | undefined, search: string) {
  const [items, setItems] = useState<ExtensionRecord[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setError(null);
    if (!kind) {
      setItems([]);
      setMemories([]);
      setLoading(false);
      return;
    }
    try {
      if (kind === 'memory') {
        const next = await controller.listMemories();
        if (current === request.current) setMemories(next);
      } else {
        const next = await controller.list({ kind, search: search.trim() || undefined });
        if (current === request.current) setItems(next);
      }
    } catch (reason) {
      if (current === request.current) setError(errorMessage(reason));
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [controller, kind, search]);

  useEffect(() => { void refresh(); }, [refresh]);

  const run = useCallback(async <T,>(id: string, action: () => Promise<T>) => {
    setBusyId(id);
    setError(null);
    try {
      const result = await action();
      await refresh();
      return result;
    } catch (reason) {
      setError(errorMessage(reason));
      return undefined;
    } finally {
      setBusyId(null);
    }
  }, [refresh]);

  return {
    items, memories, loading, busyId, error, refresh,
    install: (input: InstallExtensionInput) => run('install', () => controller.install(input)),
    uninstall: (id: string) => run(id, () => controller.uninstall(id)),
    setEnabled: (id: string, enabled: boolean) => run(id, () => controller.setEnabled(id, enabled)),
    retry: (id: string) => run(id, () => controller.retry(id)),
    oauth: (id: string) => run(id, () => controller.startOAuth(id)),
    saveMemory: (input: SaveMemoryInput) => run(input.id ?? 'new-memory', () => controller.saveMemory(input)),
    deleteMemory: (id: string) => run(id, () => controller.deleteMemory(id)),
    setMemoryEnabled: (id: string, enabled: boolean) => run(id, () => controller.setMemoryEnabled(id, enabled)),
  };
}
