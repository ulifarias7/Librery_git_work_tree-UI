import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("gitApi", {
  call: (repoPath: string, method: string, args?: unknown[]) =>
    ipcRenderer.invoke("git:call", { repoPath, method, args }),
});

contextBridge.exposeInMainWorld("agentApi", {
  call: (repoPath: string, method: string, args?: unknown[]) =>
    ipcRenderer.invoke("agent:call", { repoPath, method, args }),
});

contextBridge.exposeInMainWorld("systemApi", {
  pickDirectory: () => ipcRenderer.invoke("system:pickDirectory") as Promise<string | null>,
});
