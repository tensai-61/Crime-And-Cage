const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ccDesktop', { discover: () => ipcRenderer.invoke('cc-discover') });
