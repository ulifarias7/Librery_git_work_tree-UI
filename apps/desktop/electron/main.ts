import { app, BrowserWindow, ipcMain, dialog } from "electron";
import path from "node:path";
import { GitService } from "@librery/git-core";
import { AgentOrchestrator } from "@librery/agent-core";

/**
 * Whitelist explícita de métodos invocables desde el renderer vía IPC.
 * Reemplaza al endpoint HTTP /api/git del playground (mismo contrato,
 * mismo whitelist, ahora sobre IPC en vez de fetch).
 */
const GIT_METHODS = new Set([
  "isRepo",
  "getCurrentBranch",
  "listBranches",
  "getWorkingTree",
  "getCommitGraph",
  "stage",
  "unstage",
  "commit",
  "createBranch",
  "checkout",
  "merge",
  "getDiff",
  "getBranchDiff",
  "setLocalIdentity",
  "getConflicts",
  "abortMerge",
  "fetch",
  "pull",
  "push",
  "listWorktrees",
  "addWorktree",
  "removeWorktree",
]);

const AGENT_METHODS = new Set([
  "listAgents",
  "registerAgent",
  "setAgentStatus",
  "listWorkspaces",
  "createWorkspace",
  "closeWorkspace",
  "createIntegrationBranch",
  "checkCrossAgentConflicts",
  "mergeWorkspaceIntoIntegration",
  "requestReview",
  "approveAndMerge",
]);

// Un AgentOrchestrator por repo (es stateful: agentes y workspaces en memoria).
const orchestrators = new Map<string, AgentOrchestrator>();
function getOrchestrator(repoPath: string): AgentOrchestrator {
  let orch = orchestrators.get(repoPath);
  if (!orch) {
    orch = new AgentOrchestrator({ repoPath });
    orchestrators.set(repoPath, orch);
  }
  return orch;
}

const isDev = !app.isPackaged;
const RENDERER_DEV_URL = "http://localhost:5180";

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 720,
    backgroundColor: "#0b0b0e",
    title: "Librery — Git UI",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDev) {
    win.loadURL(RENDERER_DEV_URL);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

interface GitCallPayload {
  repoPath?: string;
  method?: string;
  args?: unknown[];
}

ipcMain.handle("git:call", async (_event, payload: GitCallPayload) => {
  const { repoPath, method, args = [] } = payload ?? {};
  if (!repoPath || !method) {
    throw new Error("Faltan repoPath o method");
  }
  if (!GIT_METHODS.has(method)) {
    throw new Error(`Método no permitido: ${method}`);
  }

  const service = new GitService(repoPath) as unknown as Record<
    string,
    (...a: unknown[]) => Promise<unknown>
  >;
  const fn = service[method];
  if (typeof fn !== "function") {
    throw new Error(`Método desconocido: ${method}`);
  }
  return fn.apply(service, args);
});

ipcMain.handle("agent:call", async (_event, payload: GitCallPayload) => {
  const { repoPath, method, args = [] } = payload ?? {};
  if (!repoPath || !method) {
    throw new Error("Faltan repoPath o method");
  }
  if (!AGENT_METHODS.has(method)) {
    throw new Error(`Método no permitido: ${method}`);
  }

  const orchestrator = getOrchestrator(repoPath) as unknown as Record<
    string,
    (...a: unknown[]) => Promise<unknown>
  >;
  const fn = orchestrator[method];
  if (typeof fn !== "function") {
    throw new Error(`Método desconocido: ${method}`);
  }
  return fn.apply(orchestrator, args);
});

ipcMain.handle("system:pickDirectory", async () => {
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory"],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
