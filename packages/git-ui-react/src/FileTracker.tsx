import { useEffect, useState, type CSSProperties } from "react";
import type { TrackedFile } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { DiffViewer } from "./DiffViewer.js";
import { theme as t } from "./theme.js";

const shell: CSSProperties = {
  fontFamily: t.fontBody,
  background: t.bgPanel,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "10px",
  padding: "1rem 1rem 1.1rem",
  color: t.text,
};

const btnAction: CSSProperties = {
  border: "none",
  borderRadius: "6px",
  background: t.accentDeep,
  color: "#fff",
  fontWeight: 700,
  fontSize: "0.72rem",
  padding: "0.3rem 0.55rem",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const btnGhost: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "6px",
  background: "transparent",
  color: t.accent,
  fontSize: "0.7rem",
  padding: "0.25rem 0.45rem",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

function actionLabel(status: TrackedFile["status"]): string | null {
  if (status === "conflicted") return null;
  if (status === "staged") return "← Quitar";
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
        padding: "0.6rem 0.35rem",
        borderBottom: `1px solid ${t.lineSoft}`,
        display: "grid",
        gridTemplateColumns: "1fr auto auto auto",
        gap: "0.4rem",
        alignItems: "center",
        background: hovered ? t.bgHover : "transparent",
        borderRadius: "6px",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span
        style={{
          wordBreak: "break-all",
          fontSize: "0.85rem",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {file.path}
      </span>
      <span
        style={{
          fontSize: "0.62rem",
          fontWeight: 700,
          textTransform: "uppercase",
          padding: "0.15rem 0.4rem",
          borderRadius: "999px",
          background:
            file.status === "conflicted" ? "rgba(251,113,133,0.2)" : t.accentSoft,
          color: file.status === "conflicted" ? t.danger : t.accent,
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
          title={file.status === "staged" ? "Quitar del stage" : "Agregar al stage (git add)"}
        >
          {label}
        </button>
      )}
    </li>
  );
}

type ChipKind = "gray" | "blue" | "pink" | "danger";

const CHIP_STYLES: Record<ChipKind, { bg: string; text: string }> = {
  gray: { bg: t.chipGrayBg, text: t.chipGrayText },
  blue: { bg: t.chipBlueBg, text: t.chipBlueText },
  pink: { bg: t.chipPinkBg, text: t.chipPinkText },
  danger: { bg: "rgba(251,113,133,0.18)", text: t.danger },
};

function Section({
  title,
  chip,
  files,
  empty,
  bulkLabel,
  onBulk,
  onAction,
  onDiff,
  disabled,
}: {
  title: string;
  chip: ChipKind;
  files: TrackedFile[];
  empty: string;
  bulkLabel?: string;
  onBulk?: () => void;
  onAction: (f: TrackedFile) => void;
  onDiff: (f: TrackedFile) => void;
  disabled: boolean;
}) {
  const { bg, text } = CHIP_STYLES[chip];
  return (
    <section style={{ marginBottom: "0.85rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "0.4rem",
        }}
      >
        <span
          style={{
            fontSize: "0.8rem",
            fontWeight: 700,
            padding: "0.3rem 0.75rem",
            borderRadius: "8px",
            background: bg,
            color: text,
          }}
        >
          {title} · {files.length}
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
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {files.length === 0 ? (
          <li style={{ color: t.textMuted, padding: "0.4rem 0.5rem", fontSize: "0.82rem" }}>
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
  const working = files.filter((f) =>
    ["untracked", "modified", "added", "deleted", "renamed"].includes(f.status)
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
          margin: "0 0 0.75rem",
          fontSize: "0.72rem",
          fontWeight: 700,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: t.textMuted,
        }}
      >
        Cambios
      </h2>

      {error && (
        <p role="alert" style={{ color: t.danger, fontSize: "0.85rem" }}>
          {error}
        </p>
      )}

      <Section
        title="Conflictos"
        chip="danger"
        files={conflicted}
        empty="Sin conflictos"
        onAction={handleFileAction}
        onDiff={(f) => setDiffPath(f.path)}
        disabled={loading}
      />
      <Section
        title="Working"
        chip="gray"
        files={working}
        empty="Sin cambios"
        bulkLabel="Stage todos"
        onBulk={() => void stageFiles(working.map((f) => f.path))}
        onAction={handleFileAction}
        onDiff={(f) => setDiffPath(f.path)}
        disabled={loading}
      />
      <Section
        title="Staged"
        chip="blue"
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
          gap: "0.5rem",
          marginTop: "0.75rem",
          paddingTop: "0.85rem",
          borderTop: `1px solid ${t.lineSoft}`,
        }}
      >
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Mensaje de commit"
          disabled={loading || staged.length === 0}
          style={{
            padding: "0.6rem",
            background: t.bg,
            border: `1px solid ${t.lineSoft}`,
            borderRadius: "8px",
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
            borderRadius: "8px",
            background: t.chipPinkBg,
            color: t.chipPinkText,
            fontWeight: 700,
            padding: "0.6rem 1rem",
            cursor: canCommit ? "pointer" : "not-allowed",
            opacity: canCommit ? 1 : 0.5,
          }}
        >
          Confirmar
        </button>
      </div>
    </div>
  );
}
