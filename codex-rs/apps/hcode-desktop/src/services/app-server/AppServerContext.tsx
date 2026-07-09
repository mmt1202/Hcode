import { createContext, useContext, type ReactNode } from 'react';
import { useAppServerRuntime } from './useAppServerRuntime';
import type { AppServerRuntimeClient } from './runtimeClient';
import type { AppServerMethods } from './methods';

interface AppServerContextValue {
  client: AppServerRuntimeClient | null;
  methods: AppServerMethods | null;
  isReady: boolean;
}

const AppServerContext = createContext<AppServerContextValue>({
  client: null,
  methods: null,
  isReady: false,
});

export function AppServerProvider({ children }: { children: ReactNode }) {
  const value = useAppServerRuntime();
  return (
    <AppServerContext.Provider value={value}>
      {children}
    </AppServerContext.Provider>
  );
}

export function useAppServer(): AppServerContextValue {
  return useContext(AppServerContext);
}
