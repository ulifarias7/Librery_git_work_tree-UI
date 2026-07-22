import { useEffect, useMemo, useState } from "react";
import type { Branch, CommitNode } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { ContextMenu } from "./ContextMenu.js";
import { BranchTree } from "./BranchTree.js";
import { theme as t } from "./theme.js";

const LANE_COLORS = ["#ffc933", "#e6a800", "#f5d76e", "#a3a3a3", "#737373"];
const ROW_H = 44;
const COL_W = 22;
const PAD_X = 16;
const PAD_Y = 18;

interface LaneCommit extends CommitNode {
  lane: number;
}

function localBranchRefs(commit: CommitNode, branches: Branch[]): string[] {
  const names = new Set(branches.map((b) => b.name));
  return commit.refs.filter((r) => names.has(r));
}

function assignLanes(commitsNewestFirst: CommitNode[]): LaneCommit[] {
  const laneByHash = new Map<string, number>();
  const freeLanes: number[] = [];
  let nextLane = 0;
  const result: LaneCommit[] = [];

  for (const commit of commitsNewestFirst) {
    let lane = laneByHash.get(commit.hash);
    if (lane === undefined) {
      lane = freeLanes.length > 0 ? (freeLanes.shift() as number) : nextLane++;
    }
    result.push({ ...commit, lane });
    const parents = commit.parents;
    if (parents.length === 0) continue;
    const [first, ...rest] = parents;
    if (!laneByHash.has(first)) laneByHash.set(first, lane);
    else {
      freeLanes.push(lane);
      freeLanes.sort((a, b) => a - b);
    }
    for (const p of rest) {
      if (!laneByHash.has(p)) {
        const childLane =
          freeLanes.length > 0 ? (freeLanes.shift() as number) : nextLane++;
        laneByHash.set(p, childLane);
      }
    }
  }
  return result;
}

function GraphCanvas({
  commits,
  selectedHash,
  onSelect,
}: {
  commits: LaneCommit[];
  selectedHash: string | null;
  onSelect: (c: CommitNode) => void;
}) {
  const maxLane = commits.reduce((m, c) => Math.max(m, c.lane), 0);
  const graphW = PAD_X * 2 + (maxLane + 1) * COL_W;
  const height = PAD_Y * 2 + commits.length * ROW_H;
  const hashIndex = new Map(commits.map((c, i) => [c.hash, i]));

  return (
    <div style={{ display: "grid", gridTemplateColumns: `${graphW + 8}px 1fr` }}>
      <svg width={graphW} height={height} style={{ display: "block" }} aria-hidden>
        {commits.map((commit, i) => {
          const x = PAD_X + commit.lane * COL_W;
          const y = PAD_Y + i * ROW_H + ROW_H / 2;
          const color = LANE_COLORS[commit.lane % LANE_COLORS.length];
          const isMerge = commit.parents.length > 1;
          const lines = commit.parents.map((parentHash) => {
            const pi = hashIndex.get(parentHash);
            if (pi === undefined) return null;
            const parent = commits[pi];
            const x2 = PAD_X + parent.lane * COL_W;
            const y2 = PAD_Y + pi * ROW_H + ROW_H / 2;
            return (
              <path
                key={`${commit.hash}-${parentHash}`}
                d={`M ${x} ${y} C ${x} ${(y + y2) / 2}, ${x2} ${(y + y2) / 2}, ${x2} ${y2}`}
                fill="none"
                stroke={LANE_COLORS[parent.lane % LANE_COLORS.length]}
                strokeWidth={isMerge ? 3 : 2.5}
                strokeLinecap="round"
              />
            );
          });
          const selected = selectedHash === commit.hash;
          return (
            <g key={commit.hash}>
              {lines}
              <circle
                cx={x}
                cy={y}
                r={selected ? 7 : isMerge ? 6.5 : 5.5}
                fill={color}
                stroke={selected ? "#fff" : isMerge ? t.yellow : "#0a0a0a"}
                strokeWidth={selected ? 2.5 : isMerge ? 2.5 : 2}
                style={{ cursor: "pointer" }}
                onClick={() => onSelect(commit)}
              />
            </g>
          );
        })}
      </svg>
      <ul style={{ listStyle: "none", margin: 0, padding: `${PAD_Y}px 0` }}>
        {commits.map((commit) => {
          const selected = selectedHash === commit.hash;
          return (
            <li
              key={commit.hash}
              style={{
                height: ROW_H,
                display: "flex",
                alignItems: "center",
                gap: "0.55rem",
                padding: "0 0.5rem",
                cursor: "pointer",
                background: selected ? t.yellowSoft : "transparent",
                borderLeft: selected
                  ? `3px solid ${t.yellow}`
                  : "3px solid transparent",
                color: t.text,
              }}
              onClick={() => onSelect(commit)}
            >
              <code
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: t.yellow,
                  minWidth: "4.2rem",
                }}
              >
                {commit.shortHash}
              </code>
              <span
                style={{
                  flex: 1,
                  fontSize: "0.9rem",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {commit.message}
                {commit.parents.length > 1 ? " · merge" : ""}
              </span>
              <span style={{ display: "flex", gap: "0.3rem", flexShrink: 0 }}>
                {commit.refs.map((ref) => (
                  <span
                    key={ref}
                    style={{
                      fontSize: "0.65rem",
                      fontWeight: 700,
                      padding: "0.15rem 0.4rem",
                      background: t.yellow,
                      color: "#0a0a0a",
                    }}
                  >
                    {ref}
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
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
        setBranches(branchList);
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
        borderTop: `3px solid ${t.yellow}`,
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
          color: t.yellow,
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
              <GraphCanvas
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
                border: `1px solid ${t.yellow}`,
                background: "transparent",
                color: t.yellow,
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
