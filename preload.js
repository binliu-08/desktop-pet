const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('petAPI', {
  saveImage: (dataUrl) => ipcRenderer.invoke('pet:save-image', dataUrl),
  getImage: () => ipcRenderer.invoke('pet:get-image'),
  openPet: () => ipcRenderer.invoke('pet:open-pet'),
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragMove: (payload) => ipcRenderer.send('pet:drag-move', payload),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
  contextMenu: () => ipcRenderer.send('pet:context-menu'),
  bounce: () => ipcRenderer.send('pet:bounce'),
  hitSessionStart: () => ipcRenderer.send('pet:hit-session', true),
  hitSessionEnd: () => ipcRenderer.send('pet:hit-session', false),
  onFacing: (cb) => {
    const handler = (_e, left) => cb(left);
    ipcRenderer.on('pet:facing', handler);
    return () => ipcRenderer.removeListener('pet:facing', handler);
  },
  onWalking: (cb) => {
    const handler = (_e, walking) => cb(walking);
    ipcRenderer.on('pet:walking', handler);
    return () => ipcRenderer.removeListener('pet:walking', handler);
  },
  onFeed: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('pet:feed', handler);
    return () => ipcRenderer.removeListener('pet:feed', handler);
  },
  onHit: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('pet:hit', handler);
    return () => ipcRenderer.removeListener('pet:hit', handler);
  },
  onReloadImage: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('pet:reload-image', handler);
    return () => ipcRenderer.removeListener('pet:reload-image', handler);
  },
});
