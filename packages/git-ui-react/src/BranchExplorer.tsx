import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Branch, Worktree } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

export interface BranchDirectoryRow {
  branch: string;
  commit: string;
  current: boolean;
  directories: string[];
  isMainWorktree: boolean;
}

function buildRows(
  branches: Branch[],
  worktrees: Worktree[],
  mainRepoPath: string
): BranchDirectoryRow[] {
  return branches.map((b) => {
    const wts = worktrees.filter((w) => {
      const name = w.branch.replace(/^refs\/heads\//, "");
      return name === b.name;
    });
    const directories =
      wts.length > 0
        ? wts.map((w) => w.path)
        : b.current
          ? [mainRepoPath]
          : [];
    return {
      branch: b.name,
      commit: b.commit,
      current: b.current,
      directories,
      isMainWorktree: wts.some((w) => w.isMain) || (b.current && wts.length === 0),
    };
  });
}

interface BranchExplorerProps {
  currentRepoPath: string;
  onOpenDirectory: (path: string) => void;
}

/**
 * Buscador de ramas + directorios (worktrees) del repositorio.
 */
export function BranchExplorer({
  currentRepoPath,
  onOpenDirectory,
}: BranchExplorerProps) {
  const { service, refresh, refreshKey } = useGit();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [worktrees, setWorktrees] = useState<Worktree[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [b, w] = await Promise.all([
          service.listBranches(),
          service.listWorktrees(),
        ]);
        if (cancelled) return;
        setBranches(b.filter((br) => !br.isRemote));
        setWorktrees(w);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey]);

  const rows = useMemo(
    () => buildRows(branches, worktrees, currentRepoPath),
    [branches, worktrees, currentRepoPath]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.branch.toLowerCase().includes(q) ||
        r.commit.toLowerCase().includes(q) ||
        r.directories.some((d) => d.toLowerCase().includes(q))
    );
  }, [rows, query]);

  async function checkout(name: string) {
    setBusy(true);
    setError(null);
    try {
      await service.checkout(name);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section style={shell}>
      <div style={headRow}>
        <div>
          <h2 style={title}>Ramas y directorios</h2>
          <p style={hint}>
            {filtered.length} de {rows.length} ramas · buscá por nombre o ruta
          </p>
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar rama o directorio…"
          style={searchInput}
          aria-label="Buscar ramas y directorios"
        />
      </div>

      {error && (
        <p role="alert" style={{ color: t.danger, fontSize: "0.85rem" }}>
          {error}
        </p>
      )}

      <div style={tableWrap}>
        <div style={tableHead}>
          <span>Rama</span>
          <span>Commit</span>
          <span>Directorio</span>
          <span>Acciones</span>
        </div>
        <ul style={list}>
          {filtered.length === 0 ? (
            <li style={empty}>Sin coincidencias</li>
          ) : (
            filtered.map((row) => (
              <li
                key={row.branch}
                style={{
                  ...rowStyle,
                  background: row.current ? t.accentSoft : "transparent",
                  borderLeft: row.current
                    ? `3px solid ${t.accent}`
                    : "3px solid transparent",
                }}
              >
                <div style={cellBranch}>
                  <strong style={{ color: row.current ? t.accent : t.text }}>
                    {row.branch}
                  </strong>
                  {row.current && (
                    <span style={badge}>actual</span>
                  )}
                </div>
                <code style={cellCommit}>
                  {row.commit.slice(0, 7) || "—"}
                </code>
                <div style={cellDirs}>
                  {row.directories.length === 0 ? (
                    <span style={{ color: t.textMuted }}>— sin worktree</span>
                  ) : (
                    row.directories.map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        title={dir}
                        style={dirBtn}
                        disabled={busy}
                        onClick={() => onOpenDirectory(dir)}
                      >
                        {shortPath(dir)}
                      </button>
                    ))
                  )}
                </div>
                <div style={cellActions}>
                  <button
                    type="button"
                    disabled={busy || row.current}
                    style={btnAction}
                    onClick={() => void checkout(row.branch)}
                  >
                    Checkout
                  </button>
                  {row.directories[0] && (
                    <button
                      type="button"
                      disabled={busy}
                      style={btnGhost}
                      onClick={() => onOpenDirectory(row.directories[0])}
                    >
                      Abrir
                    </button>
                  )}
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  );
}

function shortPath(p: string): string {
  const norm = p.replace(/\\/g, "/");
  const parts = norm.split("/").filter(Boolean);
  if (parts.length <= 3) return norm;
  return `…/${parts.slice(-3).join("/")}`;
}

const shell: CSSProperties = {
  fontFamily: t.fontBody,
  background: t.bgPanel,
  border: `1px solid ${t.line}`,
  borderTop: `3px solid ${t.accent}`,
  padding: "1rem 1.1rem 1.1rem",
  color: t.text,
};

const headRow: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.75rem",
  alignItems: "flex-end",
  justifyContent: "space-between",
  marginBottom: "0.75rem",
};

const title: CSSProperties = {
  margin: 0,
  fontFamily: t.fontDisplay,
  fontSize: "1.15rem",
  color: t.accent,
};

const hint: CSSProperties = {
  margin: "0.2rem 0 0",
  fontSize: "0.78rem",
  color: t.textMuted,
};

const searchInput: CSSProperties = {
  minWidth: "220px",
  flex: "1 1 220px",
  maxWidth: "360px",
  padding: "0.55rem 0.75rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  color: t.text,
  outline: "none",
};

const tableWrap: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  background: t.bg,
};

const tableHead: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(120px, 1.2fr) 72px minmax(140px, 1.6fr) auto",
  gap: "0.5rem",
  padding: "0.45rem 0.75rem",
  fontSize: "0.65rem",
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: t.textMuted,
  borderBottom: `1px solid ${t.lineSoft}`,
};

const list: CSSProperties = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  maxHeight: "220px",
  overflowY: "auto",
};

const rowStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(120px, 1.2fr) 72px minmax(140px, 1.6fr) auto",
  gap: "0.5rem",
  alignItems: "center",
  padding: "0.55rem 0.75rem",
  borderBottom: `1px solid ${t.lineSoft}`,
};

const cellBranch: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.4rem",
  flexWrap: "wrap",
  fontSize: "0.9rem",
};

const badge: CSSProperties = {
  fontSize: "0.6rem",
  fontWeight: 700,
  textTransform: "uppercase",
  padding: "0.1rem 0.35rem",
  background: t.accent,
  color: "#fff",
};

const cellCommit: CSSProperties = {
  fontSize: "0.78rem",
  color: t.accent,
};

const cellDirs: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "0.2rem",
  minWidth: 0,
};

const dirBtn: CSSProperties = {
  border: "none",
  background: "transparent",
  color: t.textMuted,
  fontSize: "0.75rem",
  textAlign: "left",
  padding: 0,
  cursor: "pointer",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const cellActions: CSSProperties = {
  display: "flex",
  gap: "0.3rem",
  justifyContent: "flex-end",
};

const btnAction: CSSProperties = {
  border: "none",
  background: t.accent,
  color: "#fff",
  fontWeight: 700,
  fontSize: "0.7rem",
  padding: "0.3rem 0.5rem",
  cursor: "pointer",
};

const btnGhost: CSSProperties = {
  border: `1px solid ${t.line}`,
  background: "transparent",
  color: t.accent,
  fontSize: "0.7rem",
  padding: "0.28rem 0.45rem",
  cursor: "pointer",
};

const empty: CSSProperties = {
  padding: "1rem",
  color: t.textMuted,
  fontSize: "0.85rem",
};
