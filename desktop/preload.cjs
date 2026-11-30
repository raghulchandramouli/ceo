const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("cos", {
  onLoginStatus: (callback) => ipcRenderer.on("cos:login-status", (_event, status) => callback(status)),
  currentInstance: () => ipcRenderer.invoke("cos:current-instance"),
  connect: (url) => ipcRenderer.invoke("cos:connect", url),
});
