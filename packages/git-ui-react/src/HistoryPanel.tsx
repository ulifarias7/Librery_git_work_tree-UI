import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Branch, CommitNode } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { ContextMenu } from "./ContextMenu.js";
import { MergeDialog } from "./MergeDialog.js";
import { assignLanes, CommitGraphCanvas } from "./graph/CommitGraphCanvas.js";
import { theme as t } from "./theme.js";

function localBranchRefs(commit: CommitNode, branches: Branch[]): string[] {
  const names = new Set(branches.map((b) => b.name));
  return commit.refs.filter((r) => names.has(r));
}

export function HistoryPanel({ initialLimit = 40 }: { initialLimit?: number }) {
  const { service, refreshKey, refresh } = useGit();
  const [limit, setLimit] = useState(initialLimit);
  const [commits, setCommits] = useState<CommitNode[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selected, setSelected] = useState<CommitNode | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [graph, branchList] = await Promise.all([
          service.getCommitGraph(limit),
          service.listBranches(),
        ]);
        if (cancelled) return;
        setCommits(graph);
        setBranches(branchList.filter((b) => !b.isRemote));
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey, limit]);

  const laneCommits = useMemo(() => assignLanes(commits), [commits]);
  const current = branches.find((b) => b.current)?.name ?? null;

  async function handleSelectCommit(commit: CommitNode) {
    setSelected(commit);
    const refs = localBranchRefs(commit, branches);
    if (refs.length === 0 || switching) return;

    const target = refs[0];
    if (target === current) return;

    setSwitching(true);
    setError(null);
    try {
      await service.checkout(target);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSwitching(false);
    }
  }

  return (
    <section style={shell}>
      <div style={headRow}>
        <div>
          <h2 style={title}>Historial</h2>
          <p style={hint}>
            {current ? `Rama actual: ${current} · ` : ""}
            {commits.length} commits
            {switching ? " · cambiando…" : ""}
          </p>
        </div>
        <button type="button" style={mergeBtn} onClick={() => setMergeOpen(true)}>
          ✨ Unificar ramas
        </button>
      </div>

      {loading && <p style={{ color: t.textMuted }}>Cargando…</p>}
      {error && (
        <p role="alert" style={{ color: t.danger }}>
          {error}
        </p>
      )}
      {!loading && laneCommits.length === 0 && (
        <p style={{ color: t.textMuted }}>No hay commits.</p>
      )}
      {!loading && laneCommits.length > 0 && (
        <div className="panel-scroll graph-scroll">
          <CommitGraphCanvas
            commits={laneCommits}
            selectedHash={selected?.hash ?? null}
            onSelect={(c) => void handleSelectCommit(c)}
          />
        </div>
      )}
      {!loading && commits.length >= limit && (
        <button type="button" onClick={() => setLimit((n) => n + 40)} style={loadMoreBtn}>
          Cargar más (+40)
        </button>
      )}

      {selected && (
        <ContextMenu
          commit={selected}
          branches={branches}
          onClose={() => setSelected(null)}
        />
      )}

      <MergeDialog open={mergeOpen} onClose={() => setMergeOpen(false)} />
    </section>
  );
}

const shell: CSSProperties = {
  background: t.bgPanel,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "10px",
  padding: "1rem",
  fontFamily: t.fontBody,
  color: t.text,
  minHeight: 320,
  minWidth: 0,
};

const headRow: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "0.75rem",
  flexWrap: "wrap",
  marginBottom: "0.6rem",
};

const title: CSSProperties = {
  margin: "0 0 0.2rem",
  fontFamily: t.fontBody,
  fontWeight: 700,
  fontSize: "0.72rem",
  color: t.textMuted,
  textTransform: "uppercase",
  letterSpacing: "0.12em",
};

const hint: CSSProperties = {
  margin: 0,
  fontSize: "0.78rem",
  color: t.textMuted,
};

const mergeBtn: CSSProperties = {
  border: "none",
  borderRadius: "999px",
  background: "#eef2fb",
  color: t.accentDeep,
  fontWeight: 700,
  fontSize: "0.78rem",
  padding: "0.45rem 0.9rem",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const loadMoreBtn: CSSProperties = {
  marginTop: "0.65rem",
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "8px",
  background: "transparent",
  color: t.accent,
  padding: "0.4rem 0.75rem",
  cursor: "pointer",
  fontWeight: 600,
  fontSize: "0.8rem",
};
