import { useCallback, useState } from "react";
import {
  FileTracker,
  BranchSidebar,
  HistoryPanel,
  WorktreePanel,
  TopBar,
  StatusBar,
  GitProvider,
  AgentProvider,
  AgentBoard,
} from "@librery/git-ui-react";
import { IpcGitService } from "./IpcGitService";
import { IpcAgentService } from "./IpcAgentService";
import "./styles.css";

const DEFAULT_REPO = "C:/Users/ACER/Desktop/proyectos/Librery_git_work_tree";

function createService(repoPath: string) {
  return new IpcGitService(repoPath);
}

function createAgentService(repoPath: string) {
  return new IpcAgentService(repoPath);
}

function repoNameFromPath(path: string): string {
  const clean = path.trim().replace(/[\\/]+$/, "");
  const parts = clean.split(/[\\/]/);
  return parts[parts.length - 1] || clean || "repo";
}

function PlaygroundBody({
  draftPath,
  repoPath,
  onDraftChange,
  onApply,
  onPick,
  onOpenWorktree,
}: {
  draftPath: string;
  repoPath: string;
  onDraftChange: (v: string) => void;
  onApply: () => void;
  onPick: () => void;
  onOpenWorktree: (path: string) => void;
}) {
  return (
    <div className="workspace">
      <div className="repo-panel">
        <label htmlFor="repo-path">Repo</label>
        <input
          id="repo-path"
          type="text"
          value={draftPath}
          onChange={(e) => onDraftChange(e.target.value)}
          placeholder="C:/ruta/a/tu/repo"
          onKeyDown={(e) => {
            if (e.key === "Enter") onApply();
          }}
        />
        <button type="button" className="btn btn-ghost" onClick={onPick}>
          Elegir carpeta…
        </button>
        <button type="button" className="btn btn-primary" onClick={onApply}>
          Abrir
        </button>
      </div>

      <TopBar repoName={repoNameFromPath(repoPath)} />

      <div className="main-grid">
        <BranchSidebar />
        <HistoryPanel />
        <div className="changes-col">
          <FileTracker />
          <WorktreePanel
            currentRepoPath={repoPath}
            onOpenWorktree={onOpenWorktree}
            defaultOpen
          />
        </div>
      </div>

      <AgentBoard />

      <StatusBar />
    </div>
  );
}

export function App() {
  const [draftPath, setDraftPath] = useState(DEFAULT_REPO);
  const [repoPath, setRepoPath] = useState(DEFAULT_REPO);

  const applyPath = useCallback(() => {
    setRepoPath(draftPath.trim());
  }, [draftPath]);

  const pickPath = useCallback(async () => {
    const picked = await window.systemApi.pickDirectory();
    if (picked) {
      setDraftPath(picked);
      setRepoPath(picked);
    }
  }, []);

  const openWorktree = useCallback((path: string) => {
    setDraftPath(path);
    setRepoPath(path);
  }, []);

  return (
    <div className="app-shell">
      <header className="app-top">
        <div className="app-brand">
          <p className="app-eyebrow">Librery · git work tree</p>
          <h1>
            Git <span>UI</span>
          </h1>
        </div>
        <p className="app-lead">Ramas, historial y cambios en un solo lugar.</p>
      </header>

      <GitProvider key={repoPath} repoPath={repoPath} createService={createService}>
        <AgentProvider key={repoPath} repoPath={repoPath} createService={createAgentService}>
          <PlaygroundBody
            draftPath={draftPath}
            repoPath={repoPath}
            onDraftChange={setDraftPath}
            onApply={applyPath}
            onPick={pickPath}
            onOpenWorktree={openWorktree}
          />
        </AgentProvider>
      </GitProvider>
    </div>
  );
}
