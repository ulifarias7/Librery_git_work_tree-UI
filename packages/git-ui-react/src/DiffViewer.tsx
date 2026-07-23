import { useEffect, useState } from "react";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

interface DiffViewerProps {
  path: string | null;
  onClose: () => void;
}

export function DiffViewer({ path, onClose }: DiffViewerProps) {
  const { service } = useGit();
  const [diff, setDiff] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const text = await service.getDiff(path);
        if (!cancelled) {
          setDiff(text);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [path, service]);

  if (!path) return null;

  return (
    <div
      style={{
        marginTop: "0.85rem",
        background: t.bg,
        border: `1px solid ${t.line}`,
        padding: "0.85rem",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "0.5rem",
        }}
      >
        <strong style={{ color: t.accent, fontSize: "0.85rem" }}>{path}</strong>
        <button
          type="button"
          onClick={onClose}
          style={{
            border: `1px solid ${t.lineSoft}`,
            background: "transparent",
            color: t.textMuted,
            cursor: "pointer",
          }}
        >
          Cerrar diff
        </button>
      </div>
      {loading && <p style={{ color: t.textMuted }}>Cargando…</p>}
      {error && (
        <p role="alert" style={{ color: t.danger }}>
          {error}
        </p>
      )}
      {!loading && !error && (
        <pre
          style={{
            margin: 0,
            maxHeight: 240,
            overflow: "auto",
            fontSize: "0.75rem",
            lineHeight: 1.45,
            color: t.text,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {diff}
        </pre>
      )}
    </div>
  );
}
