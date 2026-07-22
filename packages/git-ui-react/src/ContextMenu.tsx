import { useEffect, useState, type CSSProperties } from "react";
import type { Branch, CommitNode } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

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
  const [confirmCheckout, setConfirmCheckout] = useState(false);

  useEffect(() => {
    setBranchName("");
    setMergeSource("");
    setError(null);
    setConfirmCheckout(false);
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
        background: t.bgElevated,
        border: `1px solid ${t.line}`,
        borderLeft: `3px solid ${t.yellow}`,
        fontFamily: t.fontBody,
        color: t.text,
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
              color: t.yellow,
              fontWeight: 700,
            }}
          >
            Commit seleccionado
          </div>
          <div style={{ fontFamily: t.fontDisplay, fontWeight: 700 }}>
            {commit.shortHash}{" "}
            <span style={{ fontWeight: 500, color: t.textMuted }}>
              {commit.message}
            </span>
          </div>
        </div>
        <button type="button" onClick={onClose} disabled={busy} style={btnGhost}>
          Cerrar
        </button>
      </div>

      {error && (
        <p role="alert" style={{ color: t.danger, fontSize: "0.85rem" }}>
          {error}
        </p>
      )}

      <div style={{ display: "grid", gap: "0.75rem" }}>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span style={labelStyle}>Crear rama aquí</span>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <input
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="feature/nombre"
              disabled={busy}
              style={inputStyle}
            />
            <button
              type="button"
              disabled={busy || !branchName.trim()}
              onClick={() =>
                void run(() =>
                  service.createBranch(branchName.trim(), commit.hash)
                )
              }
              style={btnYellow}
            >
              Crear
            </button>
          </div>
        </label>

        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!confirmCheckout) {
              setConfirmCheckout(true);
              return;
            }
            void run(() => service.checkout(commit.hash));
          }}
          style={btnPrimary}
        >
          {confirmCheckout
            ? "Confirmar checkout (detached HEAD)"
            : "Checkout este commit"}
        </button>

        {commit.refs.length > 0 && (
          <div style={{ display: "grid", gap: "0.35rem" }}>
            <span style={labelStyle}>Ir a rama (checkout)</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
              {commit.refs.map((ref) => (
                <button
                  key={ref}
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => service.checkout(ref))}
                  style={btnYellow}
                >
                  → {ref}
                </button>
              ))}
            </div>
          </div>
        )}

        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span style={labelStyle}>Merge desde…</span>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <select
              value={mergeSource}
              onChange={(e) => setMergeSource(e.target.value)}
              disabled={busy || otherBranches.length === 0}
              style={inputStyle}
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
              style={btnYellow}
            >
              Merge
            </button>
          </div>
        </label>
      </div>
    </aside>
  );
}

const labelStyle: CSSProperties = {
  fontSize: "0.7rem",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: t.yellow,
};

const inputStyle: CSSProperties = {
  flex: 1,
  padding: "0.5rem 0.65rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  color: t.text,
};

const btnYellow: CSSProperties = {
  padding: "0.5rem 0.85rem",
  border: "none",
  background: t.yellow,
  color: "#0a0a0a",
  fontWeight: 700,
  cursor: "pointer",
};

const btnPrimary: CSSProperties = {
  padding: "0.55rem 0.85rem",
  border: "none",
  background: t.bgHover,
  color: t.yellow,
  borderBottom: `2px solid ${t.yellow}`,
  fontWeight: 600,
  cursor: "pointer",
  textAlign: "left",
};

const btnGhost: CSSProperties = {
  padding: "0.35rem 0.65rem",
  border: `1px solid ${t.lineSoft}`,
  background: "transparent",
  color: t.textMuted,
  fontWeight: 600,
  fontSize: "0.8rem",
  cursor: "pointer",
  height: "fit-content",
};
