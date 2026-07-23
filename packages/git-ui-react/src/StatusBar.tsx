import { useEffect, useState, type CSSProperties } from "react";
import type { Branch, TrackedFile } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

export function StatusBar() {
  const { service, refreshKey } = useGit();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [files, setFiles] = useState<TrackedFile[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [b, f] = await Promise.all([
          service.listBranches(),
          service.getWorkingTree(),
        ]);
        if (!cancelled) {
          setBranches(b);
          setFiles(f);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey]);

  const current = branches.find((b) => b.current) ?? null;
  const agentsActive = branches.filter(
    (b) => !b.isRemote && b.name.startsWith("agent/")
  ).length;
  const pending = files.filter((f) => f.status !== "conflicted").length;

  const syncLabel = !current
    ? "…"
    : current.ahead || current.behind
      ? `↑${current.ahead ?? 0} ↓${current.behind ?? 0}`
      : "sincronizada";

  return (
    <footer style={shell}>
      <span>
        {error ? (
          <span style={{ color: t.danger }}>{error}</span>
        ) : (
          <>
            <strong style={{ color: t.accent }}>{current?.name ?? "—"}</strong>
            {" · "}
            {syncLabel}
          </>
        )}
      </span>
      <span style={{ color: t.textMuted }}>
        {agentsActive} agentes activos · {pending} cambios sin confirmar
      </span>
    </footer>
  );
}

const shell: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "1rem",
  flexWrap: "wrap",
  padding: "0.55rem 0.9rem",
  background: "#0d0d11",
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "10px",
  color: t.text,
  fontFamily: t.fontBody,
  fontSize: "0.78rem",
};
