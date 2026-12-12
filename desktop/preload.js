// Lets the Pocket Arcade pages talk to the Windows app (board-only mode, crop).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pocketDesktop', {
  boardOnly: on => ipcRenderer.send('board-only', !!on),
  crop: r => ipcRenderer.send('crop', r),
  // Hive on the desktop: catch the mouse only over the meadow, and close it
  beesClickable: on => ipcRenderer.send('bees-clickable', !!on),
  beesClose: () => ipcRenderer.send('bees-close'),
  beesWidth: w => ipcRenderer.send('bees-width', w),
});
