// Lets the Pocket Arcade pages talk to the Windows app (board-only mode, crop).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pocketDesktop', {
  boardOnly: on => ipcRenderer.send('board-only', !!on),
  crop: r => ipcRenderer.send('crop', r),
});
