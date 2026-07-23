import { useEffect, useState, type CSSProperties } from "react";
import type { Worktree } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

interface WorktreePanelProps {
  currentRepoPath: string;
  onOpenWorktree: (path: string) => void;
  defaultOpen?: boolean;
}

/** Formulario compacto para crear worktrees (el listado está en BranchExplorer). */
export function WorktreePanel({
  currentRepoPath: _currentRepoPath,
  onOpenWorktree,
  defaultOpen = false,
}: WorktreePanelProps) {
  const { service, refresh, refreshKey } = useGit();
  const [trees, setTrees] = useState<Worktree[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState("");
  const [branch, setBranch] = useState("");
  const [createBranch, setCreateBranch] = useState(true);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(defaultOpen);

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
      await service.addWorktree(path.trim(), branch.trim(), { createBranch });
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

  const extras = trees.filter((w) => !w.isMain);

  return (
    <section style={shell}>
      <button type="button" style={toggle} onClick={() => setOpen((v) => !v)}>
        <span
          style={{
            color: t.textMuted,
            fontWeight: 700,
            fontSize: "0.72rem",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
          }}
        >
          Espacios
        </span>
        <span style={{ color: t.textMuted, fontSize: "0.8rem" }}>
          {trees.length} activos · {open ? "ocultar" : "gestionar"}
        </span>
      </button>

      {open && (
        <div style={{ marginTop: "0.75rem" }}>
          {error && (
            <p role="alert" style={{ color: t.danger, fontSize: "0.85rem" }}>
              {error}
            </p>
          )}

          {extras.length > 0 && (
            <ul style={{ listStyle: "none", margin: "0 0 0.75rem", padding: 0 }}>
              {extras.map((wt) => (
                <li key={wt.path} style={extraRow}>
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <span style={{ color: t.accent }}>{wt.branch}</span>
                    <span
                      style={{
                        color: t.textMuted,
                        fontSize: "0.7rem",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={wt.path}
                    >
                      {wt.path}
                    </span>
                  </span>
                  <div style={{ display: "flex", gap: "0.3rem", flexShrink: 0 }}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onOpenWorktree(wt.path)}
                      style={btnGhost}
                    >
                      Abrir
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void remove(wt.path)}
                      style={btnGhost}
                    >
                      {confirmRemove === wt.path ? "Confirmar" : "Eliminar"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div style={{ display: "grid", gap: "0.4rem" }}>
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
            <label
              style={{
                display: "flex",
                gap: "0.4rem",
                alignItems: "center",
                fontSize: "0.8rem",
                color: t.textMuted,
              }}
            >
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
              style={btnAccent}
            >
              + Nuevo espacio
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const shell: CSSProperties = {
  background: t.bgPanel,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "10px",
  padding: "0.75rem 0.85rem",
  color: t.text,
  fontFamily: t.fontBody,
};

const toggle: CSSProperties = {
  width: "100%",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "0.75rem",
  border: "none",
  background: "transparent",
  color: t.text,
  cursor: "pointer",
  padding: 0,
  fontFamily: t.fontBody,
};

const extraRow: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "0.35rem 0",
  borderBottom: `1px solid ${t.lineSoft}`,
  fontSize: "0.85rem",
};

const inputStyle: CSSProperties = {
  padding: "0.45rem 0.6rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "8px",
  color: t.text,
};

const btnAccent: CSSProperties = {
  border: "none",
  borderRadius: "8px",
  background: t.accentDeep,
  color: "#fff",
  fontWeight: 700,
  padding: "0.5rem 0.85rem",
  cursor: "pointer",
};

const btnGhost: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "6px",
  background: "transparent",
  color: t.textMuted,
  padding: "0.3rem 0.55rem",
  cursor: "pointer",
  fontSize: "0.75rem",
};
