"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld("gitApi", {
    call: (repoPath, method, args) => electron_1.ipcRenderer.invoke("git:call", { repoPath, method, args }),
});
electron_1.contextBridge.exposeInMainWorld("agentApi", {
    call: (repoPath, method, args) => electron_1.ipcRenderer.invoke("agent:call", { repoPath, method, args }),
});
electron_1.contextBridge.exposeInMainWorld("systemApi", {
    pickDirectory: () => electron_1.ipcRenderer.invoke("system:pickDirectory"),
});
