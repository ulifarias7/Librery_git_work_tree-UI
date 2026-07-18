import { useEffect, useState, type CSSProperties } from "react";
import type { TrackedFile } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";

const c = {
  ink: "#071525",
  inkSoft: "#1e3a5f",
  blue: "#0b6bcb",
  blueDeep: "#084a8c",
  celeste: "#4fc3f7",
  wash: "#dff4ff",
  mist: "#f4fafd",
  yellow: "#ffc933",
  yellowDeep: "#e6a800",
  line: "rgba(8, 74, 140, 0.14)",
  danger: "#c81e4a",
  white: "#ffffff",
};

const shell: CSSProperties = {
  fontFamily: '"Outfit", "Segoe UI", system-ui, sans-serif',
  background: "rgba(255,255,255,0.88)",
  border: `1px solid ${c.line}`,
  borderTop: `3px solid ${c.blueDeep}`,
  padding: "1.25rem 1.2rem 1.35rem",
  color: c.ink,
};

const title: CSSProperties = {
  margin: "0 0 1rem",
  fontFamily: '"Syne", sans-serif',
  fontWeight: 700,
  fontSize: "1.35rem",
  letterSpacing: "-0.03em",
  color: c.blueDeep,
};

const section: CSSProperties = {
  marginBottom: "1rem",
};

const sectionLabel: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "baseline",
  marginBottom: "0.4rem",
};

const sectionTitle: CSSProperties = {
  margin: 0,
  fontSize: "0.7rem",
  fontWeight: 700,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: c.blue,
};

const countStyle: CSSProperties = {
  fontFamily: '"Syne", sans-serif',
  fontWeight: 700,
  fontSize: "0.95rem",
  color: c.inkSoft,
};

const list: CSSProperties = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  borderTop: `1px solid ${c.line}`,
};

const rowBase: CSSProperties = {
  padding: "0.7rem 0.15rem",
  cursor: "pointer",
  borderBottom: `1px solid ${c.line}`,
  display: "grid",
  gridTemplateColumns: "1fr auto",
  gap: "0.75rem",
  alignItems: "center",
  transition: "background 0.15s, padding-left 0.15s",
};

function statusTone(status: string): { bg: string; fg: string } {
  if (status === "staged") return { bg: c.yellow, fg: c.ink };
  if (status === "untracked") return { bg: c.wash, fg: c.blueDeep };
  return { bg: c.mist, fg: c.blue };
}

function FileRow({
  file,
  onClick,
}: {
  file: TrackedFile;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const tone = statusTone(file.status);

  return (
    <li
      style={{
        ...rowBase,
        background: hovered ? c.wash : "transparent",
        paddingLeft: hovered ? "0.45rem" : "0.15rem",
        borderLeft: hovered ? `3px solid ${c.yellow}` : "3px solid transparent",
      }}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title="Clic para stage / unstage"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <span style={{ wordBreak: "break-all", fontSize: "0.92rem" }}>
        {file.path}
      </span>
      <span
        style={{
          fontSize: "0.65rem",
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          padding: "0.2rem 0.45rem",
          background: tone.bg,
          color: tone.fg,
        }}
      >
        {file.status}
      </span>
    </li>
  );
}

function FileSection({
  title,
  files,
  emptyText,
  onFileClick,
}: {
  title: string;
  files: TrackedFile[];
  emptyText: string;
  onFileClick: (file: TrackedFile) => void;
}) {
  return (
    <section style={section}>
      <div style={sectionLabel}>
        <h3 style={sectionTitle}>{title}</h3>
        <span style={countStyle}>{files.length}</span>
      </div>
      <ul style={list}>
        {files.length === 0 ? (
          <li
            style={{
              ...rowBase,
              cursor: "default",
              color: c.inkSoft,
              opacity: 0.65,
              borderLeft: "3px solid transparent",
            }}
          >
            {emptyText}
          </li>
        ) : (
          files.map((file) => (
            <FileRow
              key={`${file.status}:${file.path}`}
              file={file}
              onClick={() => onFileClick(file)}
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

  useEffect(() => {
    let cancelled = false;

    async function load() {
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
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey]);

  const untracked = files.filter((f) => f.status === "untracked");
  const modified = files.filter(
    (f) =>
      f.status === "modified" ||
      f.status === "added" ||
      f.status === "deleted" ||
      f.status === "renamed"
  );
  const staged = files.filter((f) => f.status === "staged");

  async function handleFileClick(file: TrackedFile) {
    setError(null);
    setLoading(true);
    try {
      if (file.status === "staged") {
        await service.unstage([file.path]);
      } else {
        await service.stage([file.path]);
      }
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleCommit() {
    setError(null);
    setLoading(true);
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
      <h2 style={title}>Working tree</h2>

      {error && (
        <p
          style={{
            color: c.danger,
            margin: "0 0 0.9rem",
            padding: "0.55rem 0",
            borderTop: `1px solid ${c.danger}33`,
            borderBottom: `1px solid ${c.danger}33`,
            fontSize: "0.88rem",
          }}
          role="alert"
        >
          {error}
        </p>
      )}

      <FileSection
        title="Sin seguimiento"
        files={untracked}
        emptyText="Vacío"
        onFileClick={handleFileClick}
      />
      <FileSection
        title="Modificados"
        files={modified}
        emptyText="Sin cambios"
        onFileClick={handleFileClick}
      />
      <FileSection
        title="En stage"
        files={staged}
        emptyText="Nada en stage"
        onFileClick={handleFileClick}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto",
          gap: "0.55rem",
          marginTop: "0.5rem",
          paddingTop: "1rem",
          borderTop: `2px solid ${c.yellow}`,
        }}
      >
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Mensaje de commit"
          disabled={loading || staged.length === 0}
          style={{
            width: "100%",
            padding: "0.7rem 0.8rem",
            border: `1px solid ${c.line}`,
            background: c.mist,
            fontFamily: "inherit",
            fontSize: "0.92rem",
            outline: "none",
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && canCommit) void handleCommit();
          }}
        />
        <button
          type="button"
          onClick={() => void handleCommit()}
          disabled={!canCommit}
          style={{
            padding: "0.7rem 1.2rem",
            border: "none",
            fontFamily: "inherit",
            fontWeight: 700,
            fontSize: "0.88rem",
            letterSpacing: "0.02em",
            cursor: canCommit ? "pointer" : "not-allowed",
            opacity: canCommit ? 1 : 0.4,
            background: c.yellow,
            color: c.ink,
          }}
        >
          Commit
        </button>
      </div>
    </div>
  );
}
