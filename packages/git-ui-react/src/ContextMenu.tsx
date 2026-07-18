import { useEffect, useState } from "react";
import type { Branch, CommitNode } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";

interface ContextMenuProps {
  commit: CommitNode;
  branches: Branch[];
  onClose: () => void;
}

export function ContextMenu({ commit, branches, onClose }: ContextMenuProps) {
  const { service, refresh } = useGit();
  const [branchName, setBranchName] = useState("");
  const [mergeSource, setMergeSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBranchName("");
    setMergeSource("");
    setError(null);
  }, [commit.hash]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const otherBranches = branches.filter((b) => !b.current);

  return (
    <aside
      style={{
        marginTop: "0.85rem",
        padding: "1rem",
        background: "rgba(255,255,255,0.95)",
        border: "1px solid rgba(8, 74, 140, 0.14)",
        borderLeft: "3px solid #ffc933",
        fontFamily: '"Outfit", system-ui, sans-serif',
        color: "#071525",
      }}
      role="dialog"
      aria-label="Acciones del commit"
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "0.75rem",
          marginBottom: "0.75rem",
        }}
      >
        <div>
          <div
            style={{
              fontSize: "0.68rem",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#0b6bcb",
              fontWeight: 700,
            }}
          >
            Commit seleccionado
          </div>
          <div
            style={{
              fontFamily: '"Syne", sans-serif',
              fontWeight: 700,
              fontSize: "1rem",
            }}
          >
            {commit.shortHash}{" "}
            <span style={{ fontWeight: 500, color: "#1e3a5f" }}>
              {commit.message}
            </span>
          </div>
          {commit.refs.length > 0 && (
            <div style={{ fontSize: "0.8rem", color: "#1e3a5f", marginTop: 4 }}>
              refs: {commit.refs.join(", ")}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          style={{
            border: "1px solid rgba(8, 74, 140, 0.2)",
            background: "transparent",
            padding: "0.35rem 0.6rem",
            cursor: "pointer",
            height: "fit-content",
          }}
        >
          Cerrar
        </button>
      </div>

      {error && (
        <p
          role="alert"
          style={{
            color: "#c81e4a",
            fontSize: "0.85rem",
            margin: "0 0 0.75rem",
          }}
        >
          {error}
        </p>
      )}

      <div
        style={{
          display: "grid",
          gap: "0.75rem",
        }}
      >
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#084a8c",
            }}
          >
            Crear rama aquí
          </span>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <input
              type="text"
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="feature/nombre"
              disabled={busy}
              style={{
                flex: 1,
                padding: "0.5rem 0.65rem",
                border: "1px solid rgba(8, 74, 140, 0.2)",
              }}
            />
            <button
              type="button"
              disabled={busy || !branchName.trim()}
              onClick={() =>
                void run(() =>
                  service.createBranch(branchName.trim(), commit.hash)
                )
              }
              style={{
                padding: "0.5rem 0.85rem",
                border: "none",
                background: "#ffc933",
                fontWeight: 700,
                cursor: "pointer",
                opacity: busy || !branchName.trim() ? 0.4 : 1,
              }}
            >
              Crear
            </button>
          </div>
        </label>

        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => service.checkout(commit.hash))}
          style={{
            padding: "0.55rem 0.85rem",
            border: "none",
            background: "#084a8c",
            color: "#fff",
            fontWeight: 600,
            cursor: "pointer",
            textAlign: "left",
          }}
        >
          Checkout este commit
        </button>

        {commit.refs.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
            {commit.refs.map((ref) => (
              <button
                key={ref}
                type="button"
                disabled={busy}
                onClick={() => void run(() => service.checkout(ref))}
                style={{
                  padding: "0.35rem 0.65rem",
                  border: "1px solid #4fc3f7",
                  background: "#dff4ff",
                  color: "#084a8c",
                  fontWeight: 600,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                }}
              >
                Checkout {ref}
              </button>
            ))}
          </div>
        )}

        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#084a8c",
            }}
          >
            Merge desde…
          </span>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <select
              value={mergeSource}
              onChange={(e) => setMergeSource(e.target.value)}
              disabled={busy || otherBranches.length === 0}
              style={{
                flex: 1,
                padding: "0.5rem 0.65rem",
                border: "1px solid rgba(8, 74, 140, 0.2)",
              }}
            >
              <option value="">Elegir rama</option>
              {otherBranches.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy || !mergeSource}
              onClick={() =>
                void run(async () => {
                  const result = await service.merge(mergeSource);
                  if (!result.success) {
                    throw new Error(
                      result.message +
                        (result.conflicts?.length
                          ? `: ${result.conflicts.join(", ")}`
                          : "")
                    );
                  }
                })
              }
              style={{
                padding: "0.5rem 0.85rem",
                border: "none",
                background: "#0b6bcb",
                color: "#fff",
                fontWeight: 700,
                cursor: "pointer",
                opacity: busy || !mergeSource ? 0.4 : 1,
              }}
            >
              Merge
            </button>
          </div>
        </label>
      </div>
    </aside>
  );
}
