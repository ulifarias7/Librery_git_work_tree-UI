import { useEffect, useState, type CSSProperties } from "react";
import type { Worktree } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

interface WorktreePanelProps {
  currentRepoPath: string;
  onOpenWorktree: (path: string) => void;
}

export function WorktreePanel({
  currentRepoPath,
  onOpenWorktree,
}: WorktreePanelProps) {
  const { service, refresh, refreshKey } = useGit();
  const [trees, setTrees] = useState<Worktree[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState("");
  const [branch, setBranch] = useState("");
  const [createBranch, setCreateBranch] = useState(true);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await service.listWorktrees();
        if (!cancelled) {
          setTrees(list);
          setError(null);
        }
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

  async function add() {
    if (!path.trim() || !branch.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await service.addWorktree(path.trim(), branch.trim(), {
        createBranch,
      });
      setPath("");
      setBranch("");
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(wtPath: string) {
    if (confirmRemove !== wtPath) {
      setConfirmRemove(wtPath);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await service.removeWorktree(wtPath, true);
      setConfirmRemove(null);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      style={{
        background: t.bgPanel,
        border: `1px solid ${t.line}`,
        borderTop: `3px solid ${t.yellow}`,
        padding: "1.1rem",
        color: t.text,
        fontFamily: t.fontBody,
      }}
    >
      <h2
        style={{
          margin: "0 0 0.75rem",
          fontFamily: t.fontDisplay,
          color: t.yellow,
          fontSize: "1.2rem",
        }}
      >
        Worktrees
      </h2>

      {error && (
        <p role="alert" style={{ color: t.danger, fontSize: "0.85rem" }}>
          {error}
        </p>
      )}

      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {trees.map((wt) => (
          <li
            key={wt.path}
            style={{
              display: "grid",
              gap: "0.35rem",
              padding: "0.65rem 0",
              borderBottom: `1px solid ${t.lineSoft}`,
            }}
          >
            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
              <strong style={{ color: t.yellow }}>{wt.branch}</strong>
              {wt.isMain && (
                <span style={{ fontSize: "0.65rem", color: t.textMuted }}>
                  principal
                </span>
              )}
              <code style={{ fontSize: "0.7rem", color: t.textMuted }}>
                {wt.commit}
              </code>
            </div>
            <span style={{ fontSize: "0.78rem", color: t.textMuted, wordBreak: "break-all" }}>
              {wt.path}
            </span>
            <div style={{ display: "flex", gap: "0.4rem" }}>
              <button
                type="button"
                disabled={busy || wt.path === currentRepoPath}
                onClick={() => onOpenWorktree(wt.path)}
                style={btnYellow}
              >
                Abrir
              </button>
              {!wt.isMain && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void remove(wt.path)}
                  style={btnGhost}
                >
                  {confirmRemove === wt.path ? "Confirmar borrar" : "Eliminar"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div
        style={{
          marginTop: "1rem",
          paddingTop: "0.85rem",
          borderTop: `1px solid ${t.line}`,
          display: "grid",
          gap: "0.5rem",
        }}
      >
        <span
          style={{
            fontSize: "0.7rem",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: t.yellow,
            fontWeight: 700,
          }}
        >
          Nuevo worktree
        </span>
        <input
          placeholder="C:/ruta/proyecto-front"
          value={path}
          onChange={(e) => setPath(e.target.value)}
          style={inputStyle}
        />
        <input
          placeholder="agent/front"
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
          style={inputStyle}
        />
        <label style={{ display: "flex", gap: "0.4rem", alignItems: "center", fontSize: "0.85rem" }}>
          <input
            type="checkbox"
            checked={createBranch}
            onChange={(e) => setCreateBranch(e.target.checked)}
          />
          Crear rama nueva
        </label>
        <button
          type="button"
          disabled={busy || !path.trim() || !branch.trim()}
          onClick={() => void add()}
          style={btnYellow}
        >
          Crear worktree
        </button>
      </div>
    </section>
  );
}

const inputStyle: CSSProperties = {
  padding: "0.5rem 0.65rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  color: t.text,
};

const btnYellow: CSSProperties = {
  border: "none",
  background: t.yellow,
  color: "#0a0a0a",
  fontWeight: 700,
  padding: "0.45rem 0.75rem",
  cursor: "pointer",
};

const btnGhost: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  background: "transparent",
  color: t.textMuted,
  padding: "0.45rem 0.75rem",
  cursor: "pointer",
};
