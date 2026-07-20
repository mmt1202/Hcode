import { useCallback } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';

export type FeatureRuntimeRequest = (method: string, params: unknown) => Promise<unknown>;

export interface FeatureRuntimeBridge {
  isReady: boolean;
  request: FeatureRuntimeRequest;
}

/**
 * Narrow integration boundary for client features migrated from mature UI
 * projects. Migrated components depend on this bridge instead of importing
 * another project's store, RPC client, database, or agent runtime.
 */
export function useFeatureRuntime(): FeatureRuntimeBridge {
  const { client, isReady } = useAppServer();

  const request = useCallback<FeatureRuntimeRequest>((method, params) => {
    if (!client || !isReady) {
      return Promise.reject(new Error('HCode Runtime 尚未就绪'));
    }
    const runtimeRequest = client.request as unknown as FeatureRuntimeRequest;
    return runtimeRequest(method, params);
  }, [client, isReady]);

  return { isReady, request };
}

