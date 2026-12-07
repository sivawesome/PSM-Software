const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  isElectron: true,
  platform: process.platform,
  setTitle: (title) => ipcRenderer.invoke('desktop:set-title', title),
  getPrinters: () => ipcRenderer.invoke('desktop:get-printers'),
  printSilent: (options) => ipcRenderer.invoke('desktop:print-silent', options),
  auth: {
    status: () => ipcRenderer.invoke('desktop:auth:status'),
    setup: (payload) => ipcRenderer.invoke('desktop:auth:setup', payload),
    login: (payload) => ipcRenderer.invoke('desktop:auth:login', payload),
    logout: (token) => ipcRenderer.invoke('desktop:auth:logout', token),
    changePassword: (payload) => ipcRenderer.invoke('desktop:auth:change-password', payload),
    listOperators: (token) => ipcRenderer.invoke('desktop:auth:list-operators', token),
    addOperator: (payload) => ipcRenderer.invoke('desktop:auth:add-operator', payload),
    removeOperator: (payload) => ipcRenderer.invoke('desktop:auth:remove-operator', payload),
  },
});
