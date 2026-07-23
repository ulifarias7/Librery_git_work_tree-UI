import { useEffect, useState, type CSSProperties } from "react";
import type { Branch, MergeResult } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

interface MergeDialogProps {
  open: boolean;
  onClose: () => void;
}

export function MergeDialog({ open, onClose }: MergeDialogProps) {
  const { service, refresh } = useGit();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [source, setSource] = useState("");
  const [result, setResult] = useState<MergeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [currentBranch, setCurrentBranch] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        const list = await service.listBranches();
        if (!cancelled) {
          setBranches(list.filter((b) => !b.current && !b.isRemote));
          setCurrentBranch(list.find((b) => b.current)?.name ?? null);
          setSource("");
          setResult(null);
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
  }, [open, service]);

  if (!open) return null;

  async function doMerge() {
    if (!source) return;
    setBusy(true);
    setError(null);
    try {
      const res = await service.merge(source);
      setResult(res);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function abortMerge() {
    setBusy(true);
    try {
      await service.abortMerge();
      setResult(null);
      refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.72)",
        display: "grid",
        placeItems: "center",
        zIndex: 50,
        padding: "1rem",
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Merge"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(420px, 100%)",
          background: t.bgElevated,
          border: `1px solid ${t.lineSoft}`,
          borderRadius: "12px",
          padding: "1.25rem",
          color: t.text,
          fontFamily: t.fontBody,
        }}
      >
        <h3
          style={{
            margin: "0 0 1rem",
            fontFamily: t.fontDisplay,
            color: t.text,
          }}
        >
          ✨ Unificar ramas
        </h3>
        <p style={{ margin: "0 0 1rem", fontSize: "0.8rem", color: t.textMuted }}>
          Se une sobre la rama actual:{" "}
          <strong style={{ color: t.accent }}>{currentBranch ?? "…"}</strong>
        </p>

        <label style={{ display: "grid", gap: "0.4rem", marginBottom: "1rem" }}>
          <span style={{ fontSize: "0.75rem", color: t.textMuted }}>
            Rama origen
          </span>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            disabled={busy}
            style={{
              padding: "0.55rem",
              background: t.bg,
              color: t.text,
              border: `1px solid ${t.lineSoft}`,
              borderRadius: "8px",
            }}
          >
            <option value="">Elegir…</option>
            {branches.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <p role="alert" style={{ color: t.danger, fontSize: "0.9rem" }}>
            {error}
          </p>
        )}

        {result && (
          <div
            style={{
              marginBottom: "1rem",
              padding: "0.75rem",
              background: t.bg,
              border: `1px solid ${result.success ? t.ok : t.danger}`,
              borderRadius: "8px",
            }}
          >
            <p style={{ margin: 0 }}>{result.message}</p>
            {result.conflicts && result.conflicts.length > 0 && (
              <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.1rem" }}>
                {result.conflicts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
          {result && !result.success && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void abortMerge()}
              style={btnDanger}
            >
              Abortar merge
            </button>
          )}
          <button type="button" onClick={onClose} style={btnGhost}>
            Cerrar
          </button>
          <button
            type="button"
            disabled={busy || !source}
            onClick={() => void doMerge()}
            style={btnAccent}
          >
            Merge
          </button>
        </div>
      </div>
    </div>
  );
}

const btnAccent: CSSProperties = {
  border: "none",
  borderRadius: "8px",
  background: t.accentDeep,
  color: "#fff",
  fontWeight: 700,
  padding: "0.5rem 0.9rem",
  cursor: "pointer",
};

const btnGhost: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "8px",
  background: "transparent",
  color: t.text,
  padding: "0.5rem 0.9rem",
  cursor: "pointer",
};

const btnDanger: CSSProperties = {
  border: "none",
  borderRadius: "8px",
  background: t.danger,
  color: "#fff",
  fontWeight: 700,
  padding: "0.5rem 0.9rem",
  cursor: "pointer",
};
