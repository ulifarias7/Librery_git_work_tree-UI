import { theme as t } from "../theme.js";
import type { CommitNode } from "@librery/git-core";

export const LANE_COLORS = ["#4c8dff", "#2f6fed", "#8fb4ff", "#6b7280", "#45454f"];
export const ROW_H = 44;
export const COL_W = 22;
export const PAD_X = 16;
export const PAD_Y = 18;

export interface LaneCommit extends CommitNode {
  lane: number;
}

export function assignLanes(commitsNewestFirst: CommitNode[]): LaneCommit[] {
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

/** Letra del "avatar" de un commit: M para merges, primera letra del mensaje para el resto. */
function commitBadgeLetter(commit: CommitNode): string {
  if (commit.parents.length > 1) return "M";
  const word = commit.message.trim().charAt(0).toUpperCase();
  return word || "•";
}

export function CommitGraphCanvas({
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
          const isMerge = commit.parents.length > 1;
          const lines = commit.parents.map((parentHash) => {
            const pi = hashIndex.get(parentHash);
            if (pi === undefined) return null;
            const parent = commits[pi];
            const x2 = PAD_X + parent.lane * COL_W;
            const y2 = PAD_Y + pi * ROW_H + ROW_H / 2;
            const isDashed = commit.lane !== parent.lane;
            return (
              <path
                key={`${commit.hash}-${parentHash}`}
                d={`M ${x} ${y} C ${x} ${(y + y2) / 2}, ${x2} ${(y + y2) / 2}, ${x2} ${y2}`}
                fill="none"
                stroke={LANE_COLORS[parent.lane % LANE_COLORS.length]}
                strokeWidth={isMerge ? 3 : 2.5}
                strokeDasharray={isDashed ? "5 4" : undefined}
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
                r={selected ? 7.5 : isMerge ? 7 : 5.5}
                fill={isMerge ? t.merge : "#fff"}
                stroke={
                  selected
                    ? "#fff"
                    : isMerge
                      ? t.mergeRing
                      : LANE_COLORS[commit.lane % LANE_COLORS.length]
                }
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
          const isMerge = commit.parents.length > 1;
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
                background: selected ? t.accentSoft : "transparent",
                borderLeft: selected
                  ? `3px solid ${t.accent}`
                  : "3px solid transparent",
                color: t.text,
              }}
              onClick={() => onSelect(commit)}
            >
              <span
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: "1.55rem",
                  height: "1.55rem",
                  borderRadius: "50%",
                  flexShrink: 0,
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  color: isMerge ? "#fff" : t.accent,
                  background: isMerge ? t.merge : t.accentSoft,
                }}
              >
                {commitBadgeLetter(commit)}
              </span>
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
              </span>
              <span style={{ display: "flex", gap: "0.3rem", flexShrink: 0 }}>
                {commit.refs.map((ref) => (
                  <span
                    key={ref}
                    style={{
                      fontSize: "0.65rem",
                      fontWeight: 700,
                      padding: "0.15rem 0.4rem",
                      background: t.accent,
                      color: "#fff",
                    }}
                  >
                    {ref}
                  </span>
                ))}
              </span>
              <code
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: t.textMuted,
                  minWidth: "3.6rem",
                  textAlign: "right",
                }}
              >
                {commit.shortHash}
              </code>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
