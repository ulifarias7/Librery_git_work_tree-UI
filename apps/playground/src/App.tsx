import { useCallback, useEffect, useState } from "react";
import {
  FileTracker,
  BranchGraph,
  BranchFlow,
  BranchExplorer,
  GitProvider,
  useGit,
  MergeDialog,
  WorktreePanel,
} from "@librery/git-ui-react";
import { ApiGitService } from "./ApiGitService";
import "./styles.css";

type SectionId = "flujo" | "ramas" | "grafo" | "archivos" | "worktrees";

const SECTIONS: { id: SectionId; label: string }[] = [
  { id: "flujo", label: "Flujo de ramas" },
  { id: "ramas", label: "Directorio de ramas" },
  { id: "grafo", label: "Árbol y commits" },
  { id: "archivos", label: "Working tree" },
  { id: "worktrees", label: "Worktrees" },
];

const DEFAULT_REPO =
  "C:/Users/ACER/Desktop/proyectos/Librery_git_work_tree";

function createService(repoPath: string) {
  return new ApiGitService(repoPath);
}

function Toolbar({ onOpenMerge }: { onOpenMerge: () => void }) {
  const { service, refresh, refreshKey } = useGit();
  const [branch, setBranch] = useState("…");
  const [isRepo, setIsRepo] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmPush, setConfirmPush] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const ok = await service.isRepo();
        if (cancelled) return;
        setIsRepo(ok);
        if (ok) {
          const b = await service.getCurrentBranch();
          if (!cancelled) setBranch(b);
        } else setBranch("—");
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setIsRepo(false);
          setBranch("—");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey]);

  async function remote(action: "fetch" | "pull" | "push") {
    if (action === "push" && !confirmPush) {
      setConfirmPush(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (action === "fetch") await service.fetch();
      if (action === "pull") await service.pull();
      if (action === "push") await service.push();
      setConfirmPush(false);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="toolbar">
      <div className="toolbar-branch">
        <span className="label">Rama</span>
        <strong>{branch}</strong>
        <span className={`pill ${isRepo === false ? "bad" : ""}`}>
          {isRepo === null ? "…" : isRepo ? "OK" : "No git"}
        </span>
      </div>
      <div className="toolbar-actions">
        <button type="button" className="btn btn-ghost-dark" disabled={busy} onClick={onOpenMerge}>
          Merge
        </button>
        <button type="button" className="btn btn-ghost-dark" disabled={busy} onClick={() => void remote("fetch")}>
          Fetch
        </button>
        <button type="button" className="btn btn-ghost-dark" disabled={busy} onClick={() => void remote("pull")}>
          Pull
        </button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void remote("push")}>
          {confirmPush ? "Confirmar push" : "Push"}
        </button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={refresh}>
          Actualizar
        </button>
      </div>
      {error && (
        <p className="toolbar-error" role="alert">
          {error}
        </p>
      )}
    </header>
  );
}

function PlaygroundBody({
  draftPath,
  repoPath,
  onDraftChange,
  onApply,
  onOpenWorktree,
}: {
  draftPath: string;
  repoPath: string;
  onDraftChange: (v: string) => void;
  onApply: () => void;
  onOpenWorktree: (path: string) => void;
}) {
  const [mergeOpen, setMergeOpen] = useState(false);
  const [section, setSection] = useState<SectionId>("flujo");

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
        <button type="button" className="btn btn-primary" onClick={onApply}>
          Abrir
        </button>
      </div>

      <Toolbar onOpenMerge={() => setMergeOpen(true)} />
      <MergeDialog open={mergeOpen} onClose={() => setMergeOpen(false)} />

      <nav className="tabs" aria-label="Secciones">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`tab ${section === s.id ? "active" : ""}`}
            onClick={() => setSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>

      <div className="section">
        {section === "flujo" && <BranchFlow />}
        {section === "ramas" && (
          <BranchExplorer
            currentRepoPath={repoPath}
            onOpenDirectory={onOpenWorktree}
          />
        )}
        {section === "grafo" && <BranchGraph />}
        {section === "archivos" && <FileTracker />}
        {section === "worktrees" && (
          <WorktreePanel
            currentRepoPath={repoPath}
            onOpenWorktree={onOpenWorktree}
            defaultOpen
          />
        )}
      </div>
    </div>
  );
}

export function App() {
  const [draftPath, setDraftPath] = useState(DEFAULT_REPO);
  const [repoPath, setRepoPath] = useState(DEFAULT_REPO);

  const applyPath = useCallback(() => {
    setRepoPath(draftPath.trim());
  }, [draftPath]);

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
        <p className="app-lead">Ramas, directorios, grafo y archivos en un solo lugar.</p>
      </header>

      <GitProvider
        key={repoPath}
        repoPath={repoPath}
        createService={createService}
      >
        <PlaygroundBody
          draftPath={draftPath}
          repoPath={repoPath}
          onDraftChange={setDraftPath}
          onApply={applyPath}
          onOpenWorktree={openWorktree}
        />
      </GitProvider>
    </div>
  );
}
