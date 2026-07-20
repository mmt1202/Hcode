import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('hcode', {
  getWsUrl: () => ipcRenderer.invoke('hcode:getWsUrl') as Promise<string>,
  getRuntimeStatus: () => ipcRenderer.invoke('hcode:runtime:status') as Promise<{ state: string; pid?: number; restartCount: number; lastError?: string }>,
  restartRuntime: () => ipcRenderer.invoke('hcode:runtime:restart') as Promise<void>,
  getLogPath: () => ipcRenderer.invoke('hcode:logs:path') as Promise<string>,
  getDiagnosticSnapshot: () => ipcRenderer.invoke('hcode:diagnostics:snapshot') as Promise<Record<string, unknown>>,
  exportDiagnostics: () => ipcRenderer.invoke('hcode:diagnostics:export') as Promise<{ exported: boolean; path?: string; reason?: string }>,
  onRuntimeEvent: (listener: (payload: Record<string, unknown>) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: Record<string, unknown>) => listener(payload);
    ipcRenderer.on('hcode:runtime-event', handler);
    return () => ipcRenderer.removeListener('hcode:runtime-event', handler);
  },
  openMenu: (name: string) => ipcRenderer.invoke('hcode:menu:open', name) as Promise<void>,
  onMenuCommand: (listener: (command: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, command: string) => listener(command);
    ipcRenderer.on('hcode:menu-command', handler);
    return () => ipcRenderer.removeListener('hcode:menu-command', handler);
  },
  onDeepLink: (listener: (payload: { action: string; params: Record<string, string> }) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: { action: string; params: Record<string, string> }) => listener(payload);
    ipcRenderer.on('hcode:deep-link', handler);
    return () => ipcRenderer.removeListener('hcode:deep-link', handler);
  },
  pickWorkspace: () => ipcRenderer.invoke('hcode:workspace:pick') as Promise<string | null>,
  pickAttachments: () => ipcRenderer.invoke('hcode:attachments:pick') as Promise<string[]>,
  window: {
    minimize: () => ipcRenderer.invoke('hcode:window:minimize') as Promise<void>,
    toggleMaximize: () => ipcRenderer.invoke('hcode:window:toggleMaximize') as Promise<boolean>,
    close: () => ipcRenderer.invoke('hcode:window:close') as Promise<void>,
    isMaximized: () => ipcRenderer.invoke('hcode:window:isMaximized') as Promise<boolean>,
  },
});
