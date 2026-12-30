'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  load: () => ipcRenderer.sendSync('db:load'),
  save: json => ipcRenderer.send('db:save', json),
  backup: reason => ipcRenderer.sendSync('db:backup', reason),
  backups: () => ipcRenderer.invoke('db:backups'),
  readBackup: name => ipcRenderer.invoke('db:readBackup', name),
  openFolder: () => ipcRenderer.invoke('db:folder'),
  info: () => ipcRenderer.invoke('db:info'),
  exportFile: (name, text) => ipcRenderer.invoke('file:export', name, text),
  print: () => ipcRenderer.invoke('page:print'),
  pdf: name => ipcRenderer.invoke('page:pdf', name),
  updCheck: () => ipcRenderer.invoke('upd:check'),
  updDownload: () => ipcRenderer.invoke('upd:download'),
  updInstall: () => ipcRenderer.invoke('upd:install'),
  on: cb => { ipcRenderer.on('msg', (e, m) => cb(m)); },
});
