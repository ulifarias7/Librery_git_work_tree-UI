import { useEffect, useState, type CSSProperties } from "react";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

interface TopBarProps {
  repoName: string;
}

export function TopBar({ repoName }: TopBarProps) {
  const { service, refresh, refreshKey } = useGit();
  const [branch, setBranch] = useState("…");
  const [isRepo, setIsRepo] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmPush, setConfirmPush] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const ok = await service.isRepo();
        if (cancelled) return;
        setIsRepo(ok);
        if (ok) {
          const b = await service.getCurrentBranch();
          if (!cancelled) setBranch(b);
        } else setBranch("—");
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setIsRepo(false);
          setBranch("—");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey]);

  async function remote(action: "fetch" | "pull" | "push") {
    if (action === "push" && !confirmPush) {
      setConfirmPush(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (action === "fetch") await service.fetch();
      if (action === "pull") await service.pull();
      if (action === "push") await service.push();
      setConfirmPush(false);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <header style={shell}>
      <div style={left}>
        <span style={repoIcon} aria-hidden>
          ⑂
        </span>
        <strong style={repoNameStyle}>{repoName}</strong>
        <span
          style={{
            ...pill,
            background: t.currentBg,
            color: isRepo === false ? t.danger : t.currentText,
          }}
        >
          {isRepo === null ? "…" : isRepo ? branch : "sin repo"}
        </span>
      </div>
      <div style={right}>
        <button type="button" disabled={busy} onClick={() => void remote("fetch")} style={ghostBtn}>
          ↓ Fetch
        </button>
        <button type="button" disabled={busy} onClick={() => void remote("pull")} style={ghostBtn}>
          ⇓ Pull
        </button>
        <button type="button" disabled={busy} onClick={() => void remote("push")} style={primaryBtn}>
          ↑ {confirmPush ? "Confirmar" : "Push"}
        </button>
        <button type="button" disabled={busy} onClick={refresh} style={ghostBtn} title="Actualizar">
          ⟳
        </button>
        <button
          type="button"
          style={{ ...ghostBtn, padding: "0.4rem 0.55rem" }}
          title="Buscar rama"
          onClick={() => {
            const el = document.querySelector<HTMLInputElement>(
              'input[aria-label="Buscar ramas"]'
            );
            el?.focus();
          }}
        >
          ⌕
        </button>
      </div>
      {error && (
        <p style={errorStyle} role="alert">
          {error}
        </p>
      )}
    </header>
  );
}

const shell: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.65rem 1rem",
  alignItems: "center",
  padding: "0.65rem 0.9rem",
  background: "linear-gradient(105deg, #17171d, #0e0e12)",
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "10px",
  fontFamily: t.fontBody,
  color: t.text,
};

const left: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.5rem",
};

const repoIcon: CSSProperties = {
  color: t.accent,
  fontSize: "1rem",
};

const repoNameStyle: CSSProperties = {
  fontFamily: t.fontDisplay,
  fontSize: "1rem",
};

const pill: CSSProperties = {
  fontSize: "0.72rem",
  fontWeight: 700,
  padding: "0.22rem 0.65rem",
  borderRadius: "999px",
};

const right: CSSProperties = {
  display: "flex",
  gap: "0.35rem",
  marginLeft: "auto",
};

const ghostBtn: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "8px",
  background: "#1c1c22",
  color: t.textMuted,
  fontWeight: 600,
  fontSize: "0.78rem",
  padding: "0.4rem 0.65rem",
  cursor: "pointer",
};

const primaryBtn: CSSProperties = {
  border: "none",
  borderRadius: "8px",
  background: t.accentDeep,
  color: "#fff",
  fontWeight: 700,
  fontSize: "0.78rem",
  padding: "0.4rem 0.65rem",
  cursor: "pointer",
};

const errorStyle: CSSProperties = {
  width: "100%",
  margin: 0,
  color: t.danger,
  fontSize: "0.8rem",
};
