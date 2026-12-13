// Lets the Pocket Arcade pages talk to the Windows app (board-only mode, crop, floating 8 Ball).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pocketDesktop', {
  boardOnly: on => ipcRenderer.send('board-only', !!on),
  crop: r => ipcRenderer.send('crop', r),
  openFloat: () => ipcRenderer.send('float-open'),
  floatHit: on => ipcRenderer.send('float-hit', !!on),
  floatExit: carried => ipcRenderer.send('float-exit', !!carried),
  floatLayer: k => ipcRenderer.send('float-layer', k === 'desk' ? 'desk' : 'top'),
  hideKeyGet: () => ipcRenderer.invoke('hide-key-get'),
  hideKeySet: k => ipcRenderer.invoke('hide-key-set', String(k)),
  hideNow: () => ipcRenderer.send('hide-now'),
});
