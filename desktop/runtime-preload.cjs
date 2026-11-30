const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("deskHost", {
  request: (cmd) => ipcRenderer.invoke("cos:runtime-desk", cmd),
});
