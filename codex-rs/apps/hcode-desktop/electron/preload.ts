import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('hcode', {
  getWsUrl: () => ipcRenderer.invoke('hcode:getWsUrl') as Promise<string>,
});
