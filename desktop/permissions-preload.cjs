const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("permissions", {
  status: () => ipcRenderer.invoke("cos:permissions-status"),
  prompt: () => ipcRenderer.invoke("cos:permissions-prompt"),
  settings: (permission) => ipcRenderer.invoke("cos:permissions-settings", permission),
  finder: () => ipcRenderer.invoke("cos:permissions-finder"),
  move: () => ipcRenderer.invoke("cos:permissions-move"),
  drag: () => ipcRenderer.send("cos:permissions-drag"),
  close: (proceed) => ipcRenderer.invoke("cos:permissions-close", proceed),
});
