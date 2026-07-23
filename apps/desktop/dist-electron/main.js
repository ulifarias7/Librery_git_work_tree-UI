"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const node_path_1 = __importDefault(require("node:path"));
const git_core_1 = require("@librery/git-core");
const agent_core_1 = require("@librery/agent-core");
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
const orchestrators = new Map();
function getOrchestrator(repoPath) {
    let orch = orchestrators.get(repoPath);
    if (!orch) {
        orch = new agent_core_1.AgentOrchestrator({ repoPath });
        orchestrators.set(repoPath, orch);
    }
    return orch;
}
const isDev = !electron_1.app.isPackaged;
const RENDERER_DEV_URL = "http://localhost:5180";
function createWindow() {
    const win = new electron_1.BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1080,
        minHeight: 720,
        backgroundColor: "#0b0b0e",
        title: "Librery — Git UI",
        webPreferences: {
            preload: node_path_1.default.join(__dirname, "preload.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    });
    if (isDev) {
        win.loadURL(RENDERER_DEV_URL);
        win.webContents.openDevTools({ mode: "detach" });
    }
    else {
        win.loadFile(node_path_1.default.join(__dirname, "../dist/index.html"));
    }
}
electron_1.ipcMain.handle("git:call", async (_event, payload) => {
    const { repoPath, method, args = [] } = payload ?? {};
    if (!repoPath || !method) {
        throw new Error("Faltan repoPath o method");
    }
    if (!GIT_METHODS.has(method)) {
        throw new Error(`Método no permitido: ${method}`);
    }
    const service = new git_core_1.GitService(repoPath);
    const fn = service[method];
    if (typeof fn !== "function") {
        throw new Error(`Método desconocido: ${method}`);
    }
    return fn.apply(service, args);
});
electron_1.ipcMain.handle("agent:call", async (_event, payload) => {
    const { repoPath, method, args = [] } = payload ?? {};
    if (!repoPath || !method) {
        throw new Error("Faltan repoPath o method");
    }
    if (!AGENT_METHODS.has(method)) {
        throw new Error(`Método no permitido: ${method}`);
    }
    const orchestrator = getOrchestrator(repoPath);
    const fn = orchestrator[method];
    if (typeof fn !== "function") {
        throw new Error(`Método desconocido: ${method}`);
    }
    return fn.apply(orchestrator, args);
});
electron_1.ipcMain.handle("system:pickDirectory", async () => {
    const result = await electron_1.dialog.showOpenDialog({
        properties: ["openDirectory"],
    });
    if (result.canceled || result.filePaths.length === 0)
        return null;
    return result.filePaths[0];
});
electron_1.app.whenReady().then(createWindow);
electron_1.app.on("window-all-closed", () => {
    if (process.platform !== "darwin")
        electron_1.app.quit();
});
electron_1.app.on("activate", () => {
    if (electron_1.BrowserWindow.getAllWindows().length === 0)
        createWindow();
});
