import { useEffect, useState, type CSSProperties } from "react";
import type { TrackedFile } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { DiffViewer } from "./DiffViewer.js";
import { theme as t } from "./theme.js";

const shell: CSSProperties = {
  fontFamily: t.fontBody,
  background: t.bgPanel,
  border: `1px solid ${t.line}`,
  borderTop: `3px solid ${t.yellow}`,
  padding: "1.25rem 1.2rem 1.35rem",
  color: t.text,
};

const btnAction: CSSProperties = {
  border: "none",
  background: t.yellow,
  color: "#0a0a0a",
  fontWeight: 700,
  fontSize: "0.72rem",
  padding: "0.3rem 0.55rem",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const btnGhost: CSSProperties = {
  border: `1px solid ${t.line}`,
  background: "transparent",
  color: t.yellow,
  fontSize: "0.7rem",
  padding: "0.25rem 0.45rem",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

function actionLabel(status: TrackedFile["status"]): string | null {
  if (status === "conflicted") return null;
  if (status === "staged") return "← Quitar";
  if (status === "untracked") return "→ Stage";
  return "→ Stage";
}

function FileRow({
  file,
  onAction,
  onDiff,
  disabled,
}: {
  file: TrackedFile;
  onAction: () => void;
  onDiff: () => void;
  disabled: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const label = actionLabel(file.status);

  return (
    <li
      style={{
        padding: "0.65rem 0.35rem",
        borderBottom: `1px solid ${t.lineSoft}`,
        display: "grid",
        gridTemplateColumns: "1fr auto auto auto",
        gap: "0.45rem",
        alignItems: "center",
        background: hovered ? t.bgHover : "transparent",
        borderLeft: hovered ? `3px solid ${t.yellow}` : "3px solid transparent",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span style={{ wordBreak: "break-all", fontSize: "0.9rem" }}>{file.path}</span>
      <span
        style={{
          fontSize: "0.65rem",
          fontWeight: 700,
          textTransform: "uppercase",
          padding: "0.15rem 0.4rem",
          background:
            file.status === "conflicted"
              ? "rgba(251,113,133,0.2)"
              : t.yellowSoft,
          color: file.status === "conflicted" ? t.danger : t.yellow,
        }}
      >
        {file.status}
      </span>
      <button type="button" onClick={onDiff} style={btnGhost} disabled={disabled}>
        Diff
      </button>
      {label && (
        <button
          type="button"
          onClick={onAction}
          disabled={disabled}
          style={{
            ...btnAction,
            opacity: disabled ? 0.4 : 1,
            cursor: disabled ? "not-allowed" : "pointer",
          }}
          title={
            file.status === "staged"
              ? "Quitar del stage"
              : file.status === "untracked"
                ? "Agregar al stage (git add)"
                : "Pasar a stage (git add)"
          }
        >
          {label}
        </button>
      )}
    </li>
  );
}

function Section({
  title,
  files,
  empty,
  bulkLabel,
  onBulk,
  onAction,
  onDiff,
  disabled,
}: {
  title: string;
  files: TrackedFile[];
  empty: string;
  bulkLabel?: string;
  onBulk?: () => void;
  onAction: (f: TrackedFile) => void;
  onDiff: (f: TrackedFile) => void;
  disabled: boolean;
}) {
  return (
    <section style={{ marginBottom: "0.9rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "0.35rem",
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: "0.7rem",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: t.yellow,
          }}
        >
          {title}
        </h3>
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <span style={{ fontFamily: t.fontDisplay, color: t.textMuted }}>
            {files.length}
          </span>
          {bulkLabel && onBulk && files.length > 0 && (
            <button
              type="button"
              onClick={onBulk}
              disabled={disabled}
              style={{
                ...btnAction,
                opacity: disabled ? 0.4 : 1,
                cursor: disabled ? "not-allowed" : "pointer",
              }}
            >
              {bulkLabel}
            </button>
          )}
        </div>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {files.length === 0 ? (
          <li style={{ color: t.textMuted, padding: "0.5rem 0", fontSize: "0.85rem" }}>
            {empty}
          </li>
        ) : (
          files.map((f) => (
            <FileRow
              key={`${f.status}:${f.path}`}
              file={f}
              onAction={() => onAction(f)}
              onDiff={() => onDiff(f)}
              disabled={disabled}
            />
          ))
        )}
      </ul>
    </section>
  );
}

export function FileTracker() {
  const { service, refreshKey, refresh } = useGit();
  const [files, setFiles] = useState<TrackedFile[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [diffPath, setDiffPath] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const tree = await service.getWorkingTree();
        if (!cancelled) {
          setFiles(tree);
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

  const conflicted = files.filter((f) => f.status === "conflicted");
  const untracked = files.filter((f) => f.status === "untracked");
  const modified = files.filter((f) =>
    ["modified", "added", "deleted", "renamed"].includes(f.status)
  );
  const staged = files.filter((f) => f.status === "staged");

  async function stageFiles(paths: string[]) {
    if (paths.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      await service.stage(paths);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function unstageFiles(paths: string[]) {
    if (paths.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      await service.unstage(paths);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleFileAction(file: TrackedFile) {
    if (file.status === "conflicted") return;
    if (file.status === "staged") await unstageFiles([file.path]);
    else await stageFiles([file.path]);
  }

  async function handleCommit() {
    setLoading(true);
    setError(null);
    try {
      await service.commit(message);
      setMessage("");
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const canCommit = !loading && staged.length > 0 && Boolean(message.trim());

  return (
    <div style={shell}>
      <h2
        style={{
          margin: "0 0 0.35rem",
          fontFamily: t.fontDisplay,
          color: t.yellow,
          fontSize: "1.3rem",
        }}
      >
        Working tree
      </h2>
      <p style={{ margin: "0 0 1rem", fontSize: "0.8rem", color: t.textMuted }}>
        Sin seguimiento / modificados → Stage → Commit. Usá los botones amarillos.
      </p>

      {error && (
        <p role="alert" style={{ color: t.danger, fontSize: "0.9rem" }}>
          {error}
        </p>
      )}

      <Section
        title="Conflictos"
        files={conflicted}
        empty="Sin conflictos"
        onAction={handleFileAction}
        onDiff={(f) => setDiffPath(f.path)}
        disabled={loading}
      />
      <Section
        title="Sin seguimiento"
        files={untracked}
        empty="Vacío"
        bulkLabel="Stage todos"
        onBulk={() => void stageFiles(untracked.map((f) => f.path))}
        onAction={handleFileAction}
        onDiff={(f) => setDiffPath(f.path)}
        disabled={loading}
      />
      <Section
        title="Modificados"
        files={modified}
        empty="Sin cambios"
        bulkLabel="Stage todos"
        onBulk={() => void stageFiles(modified.map((f) => f.path))}
        onAction={handleFileAction}
        onDiff={(f) => setDiffPath(f.path)}
        disabled={loading}
      />
      <Section
        title="En stage"
        files={staged}
        empty="Nada en stage"
        bulkLabel="Quitar todos"
        onBulk={() => void unstageFiles(staged.map((f) => f.path))}
        onAction={handleFileAction}
        onDiff={(f) => setDiffPath(f.path)}
        disabled={loading}
      />

      <DiffViewer path={diffPath} onClose={() => setDiffPath(null)} />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto",
          gap: "0.5rem",
          marginTop: "0.75rem",
          paddingTop: "0.85rem",
          borderTop: `2px solid ${t.yellow}`,
        }}
      >
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Mensaje de commit"
          disabled={loading || staged.length === 0}
          style={{
            padding: "0.65rem",
            background: t.bg,
            border: `1px solid ${t.lineSoft}`,
            color: t.text,
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && canCommit) void handleCommit();
          }}
        />
        <button
          type="button"
          disabled={!canCommit}
          onClick={() => void handleCommit()}
          style={{
            border: "none",
            background: t.yellow,
            color: "#0a0a0a",
            fontWeight: 700,
            padding: "0.65rem 1rem",
            cursor: canCommit ? "pointer" : "not-allowed",
            opacity: canCommit ? 1 : 0.4,
          }}
        >
          Commit
        </button>
      </div>
    </div>
  );
}
