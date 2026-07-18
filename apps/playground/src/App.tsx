import { useCallback, useEffect, useState } from "react";
import { FileTracker, BranchGraph, GitProvider, useGit } from "@librery/git-ui-react";
import { ApiGitService } from "./ApiGitService";
import "./styles.css";

const DEFAULT_REPO =
  "C:/Users/ACER/Desktop/proyectos/Librery_git_work_tree";

function createService(repoPath: string) {
  return new ApiGitService(repoPath);
}

function Header() {
  const { service, refresh, refreshKey } = useGit();
  const [branch, setBranch] = useState<string>("…");
  const [isRepo, setIsRepo] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const ok = await service.isRepo();
        if (cancelled) return;
        setIsRepo(ok);
        if (ok) {
          const b = await service.getCurrentBranch();
          if (!cancelled) setBranch(b);
        } else {
          setBranch("—");
        }
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setIsRepo(false);
          setBranch("—");
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey]);

  return (
    <header className="header-bar">
      <div className="header-meta">
        <span className="label">Rama activa</span>
        <span className="branch">{branch}</span>
      </div>
      <div
        className={`header-status ${isRepo === false ? "is-bad" : ""}`}
      >
        <span className="dot" aria-hidden />
        {isRepo === null
          ? "Comprobando…"
          : isRepo
            ? "Repositorio válido"
            : "No es un repositorio Git"}
      </div>
      <button
        type="button"
        className="btn btn-quiet"
        onClick={refresh}
        style={{ marginLeft: "auto" }}
      >
        Actualizar
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </header>
  );
}

function PlaygroundBody({
  draftPath,
  onDraftChange,
  onApply,
}: {
  draftPath: string;
  onDraftChange: (v: string) => void;
  onApply: () => void;
}) {
  return (
    <>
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
      <Header />
      <div className="layout-grid">
        <BranchGraph />
        <FileTracker />
      </div>
    </>
  );
}

export function App() {
  const [draftPath, setDraftPath] = useState(DEFAULT_REPO);
  const [repoPath, setRepoPath] = useState(DEFAULT_REPO);

  const applyPath = useCallback(() => {
    setRepoPath(draftPath.trim());
  }, [draftPath]);

  return (
    <div className="app-shell">
      <header className="app-top">
        <div className="app-brand">
          <p className="app-eyebrow">Librery · git work tree</p>
          <h1>
            Git <span>UI</span>
          </h1>
        </div>
        <p className="app-lead">
          Control de versiones con mouse: grafo, archivos, stage y commit
          sobre un repo local real.
        </p>
      </header>

      <GitProvider
        key={repoPath}
        repoPath={repoPath}
        createService={createService}
      >
        <PlaygroundBody
          draftPath={draftPath}
          onDraftChange={setDraftPath}
          onApply={applyPath}
        />
      </GitProvider>
    </div>
  );
}
