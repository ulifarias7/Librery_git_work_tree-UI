import { useEffect, useMemo, useState } from "react";
import type { Branch, CommitNode } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { ContextMenu } from "./ContextMenu.js";
import { BranchTree } from "./BranchTree.js";
import { assignLanes, CommitGraphCanvas } from "./graph/CommitGraphCanvas.js";
import { theme as t } from "./theme.js";

function localBranchRefs(commit: CommitNode, branches: Branch[]): string[] {
  const names = new Set(branches.map((b) => b.name));
  return commit.refs.filter((r) => names.has(r));
}

export function BranchGraph({ initialLimit = 40 }: { initialLimit?: number }) {
  const { service, refreshKey, refresh } = useGit();
  const [limit, setLimit] = useState(initialLimit);
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);
  const [commits, setCommits] = useState<CommitNode[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selected, setSelected] = useState<CommitNode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [graph, branchList] = await Promise.all([
          service.getCommitGraph(limit, selectedBranch ?? undefined),
          service.listBranches(),
        ]);
        if (cancelled) return;
        setCommits(graph);
        setBranches(branchList.filter((b) => !b.isRemote));
        setError(null);
        setSelected(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey, limit, selectedBranch]);

  const laneCommits = useMemo(() => assignLanes(commits), [commits]);

  async function handleSelectCommit(commit: CommitNode) {
    setSelected(commit);
    const refs = localBranchRefs(commit, branches);
    if (refs.length === 0 || switching) return;

    const target = refs[0];
    const current = branches.find((b) => b.current)?.name;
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

  function handleSelectBranch(name: string | null) {
    setSelectedBranch(name);
    setLimit(initialLimit);
    setSelected(null);
  }

  return (
    <section
      style={{
        background: t.bgPanel,
        border: `1px solid ${t.line}`,
        borderTop: `3px solid ${t.accent}`,
        padding: "1.1rem 1rem 1.25rem",
        fontFamily: t.fontBody,
        color: t.text,
        minHeight: 320,
      }}
    >
      <h2
        style={{
          margin: "0 0 0.35rem",
          fontFamily: t.fontDisplay,
          fontWeight: 700,
          fontSize: "1.3rem",
          color: t.accent,
        }}
      >
        Grafo de ramas
      </h2>
      <p style={{ margin: "0 0 0.6rem", fontSize: "0.78rem", color: t.textMuted }}>
        Elegí una rama a la izquierda · {commits.length} commits
        {selectedBranch ? ` en ${selectedBranch}` : " (todas)"}
        {switching ? " · cambiando…" : ""}
      </p>

      {loading && <p style={{ color: t.textMuted }}>Cargando…</p>}
      {error && (
        <p role="alert" style={{ color: t.danger }}>
          {error}
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(160px, 220px) minmax(0, 1fr)",
          gap: "0.65rem",
          alignItems: "stretch",
        }}
      >
        <BranchTree
          branches={branches}
          selectedBranch={selectedBranch}
          onSelectBranch={handleSelectBranch}
        />

        <div>
          {!loading && laneCommits.length === 0 && (
            <p style={{ color: t.textMuted }}>No hay commits en esta vista.</p>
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
            <button
              type="button"
              onClick={() => setLimit((n) => n + 40)}
              style={{
                marginTop: "0.65rem",
                border: `1px solid ${t.accent}`,
                background: "transparent",
                color: t.accent,
                padding: "0.4rem 0.75rem",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "0.8rem",
              }}
            >
              Cargar más (+40)
            </button>
          )}
        </div>
      </div>

      {selected && (
        <ContextMenu
          commit={selected}
          branches={branches}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}
