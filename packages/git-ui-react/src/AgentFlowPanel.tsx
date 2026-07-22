import { useEffect, useState, type CSSProperties } from "react";
import type { Branch } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

const AGENT_FRONT = "agent/front";
const AGENT_BACK = "agent/back";
const PRE_MAIN = "pre-main";

function pickBaseBranch(branches: Branch[]): string {
  const current = branches.find((b) => b.current)?.name;
  if (current === "main" || current === "master") return current;
  if (branches.some((b) => b.name === "main")) return "main";
  if (branches.some((b) => b.name === "master")) return "master";
  return current ?? "master";
}

function hasBranch(branches: Branch[], name: string): boolean {
  return branches.some((b) => b.name === name);
}

export function AgentFlowPanel({
  branches,
  onBusyChange,
}: {
  branches: Branch[];
  onBusyChange?: (busy: boolean) => void;
}) {
  const { service, refresh } = useGit();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const base = pickBaseBranch(branches);
  const hasFront = hasBranch(branches, AGENT_FRONT);
  const hasBack = hasBranch(branches, AGENT_BACK);
  const hasPre = hasBranch(branches, PRE_MAIN);

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function ensureBranch(name: string, fromRef: string) {
    const list = await service.listBranches();
    if (!hasBranch(list, name)) {
      await service.createBranch(name, fromRef);
    }
  }

  async function mergeIntoCurrent(source: string) {
    const result = await service.merge(source);
    if (!result.success) {
      throw new Error(
        result.message +
          (result.conflicts?.length ? `: ${result.conflicts.join(", ")}` : "")
      );
    }
  }

  return (
    <div style={wrap}>
      <span style={label}>Agentes · base {base}</span>
      <div style={row}>
        <button
          type="button"
          disabled={busy || hasFront}
          style={chip(hasFront)}
          onClick={() => void run(() => ensureBranch(AGENT_FRONT, base))}
        >
          {hasFront ? "✓ front" : "+ front"}
        </button>
        <button
          type="button"
          disabled={busy || hasBack}
          style={chip(hasBack)}
          onClick={() => void run(() => ensureBranch(AGENT_BACK, base))}
        >
          {hasBack ? "✓ back" : "+ back"}
        </button>
        <button
          type="button"
          disabled={busy || !hasFront}
          style={ghost}
          onClick={() => void run(() => service.checkout(AGENT_FRONT))}
        >
          → front
        </button>
        <button
          type="button"
          disabled={busy || !hasBack}
          style={ghost}
          onClick={() => void run(() => service.checkout(AGENT_BACK))}
        >
          → back
        </button>
        <button
          type="button"
          disabled={busy || hasPre}
          style={chip(hasPre)}
          onClick={() => void run(() => ensureBranch(PRE_MAIN, base))}
        >
          {hasPre ? "✓ pre-main" : "+ pre-main"}
        </button>
        <button
          type="button"
          disabled={busy || !hasFront || !hasBack}
          style={primary}
          onClick={() =>
            void run(async () => {
              await ensureBranch(PRE_MAIN, base);
              await service.checkout(PRE_MAIN);
              await mergeIntoCurrent(AGENT_FRONT);
              await mergeIntoCurrent(AGENT_BACK);
            })
          }
        >
          Unir → pre-main
        </button>
      </div>
      {error && (
        <p role="alert" style={{ margin: "0.4rem 0 0", color: t.danger, fontSize: "0.8rem" }}>
          {error}
        </p>
      )}
    </div>
  );
}

const wrap: CSSProperties = {
  marginBottom: "0.75rem",
  padding: "0.55rem 0.7rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
};

const label: CSSProperties = {
  display: "block",
  fontSize: "0.65rem",
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: t.yellow,
  fontWeight: 700,
  marginBottom: "0.4rem",
};

const row: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.35rem",
  alignItems: "center",
};

function chip(done: boolean): CSSProperties {
  return {
    border: "none",
    background: done ? t.bgHover : t.yellow,
    color: done ? t.ok : "#0a0a0a",
    fontWeight: 700,
    fontSize: "0.72rem",
    padding: "0.3rem 0.55rem",
    cursor: done ? "default" : "pointer",
  };
}

const primary: CSSProperties = {
  border: "none",
  background: t.yellow,
  color: "#0a0a0a",
  fontWeight: 700,
  fontSize: "0.72rem",
  padding: "0.3rem 0.55rem",
  cursor: "pointer",
};

const ghost: CSSProperties = {
  border: `1px solid ${t.line}`,
  background: "transparent",
  color: t.yellow,
  fontWeight: 600,
  fontSize: "0.72rem",
  padding: "0.28rem 0.5rem",
  cursor: "pointer",
};
