import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Branch, CommitNode } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

const COL_W = 210;
const ROW_H = 76;
const NODE_W = 158;
const NODE_H = 46;
const PAD = 22;

interface FlowNode {
  branch: Branch;
  depth: number;
  x: number;
  y: number;
}

function isBaseName(name: string): boolean {
  return name === "master" || name === "main";
}

/**
 * Deriva la rama "padre" de cada rama.
 *
 * Regla: la base (master/main) es la raíz. Las ramas que están sobre el tronco
 * de la base (mismo commit o commits anteriores) cuelgan directo de la base.
 * Sólo las ramas que divergieron (tienen commits propios fuera del tronco) se
 * enganchan a la rama divergente más cercana; si no hay, a la base.
 */
function computeParents(
  branches: Branch[],
  commits: CommitNode[]
): { parents: Map<string, string | null>; base: string | null } {
  const parentsOf = new Map(commits.map((c) => [c.hash, c.parents]));
  const memo = new Map<string, Set<string>>();

  function ancestors(hash: string): Set<string> {
    const cached = memo.get(hash);
    if (cached) return cached;
    const set = new Set<string>();
    const stack = [...(parentsOf.get(hash) ?? [])];
    while (stack.length) {
      const h = stack.pop() as string;
      if (set.has(h)) continue;
      set.add(h);
      for (const p of parentsOf.get(h) ?? []) stack.push(p);
    }
    memo.set(hash, set);
    return set;
  }

  const result = new Map<string, string | null>();
  if (branches.length === 0) return { parents: result, base: null };

  // Elegir base: master/main, o la rama con historia más larga (tronco).
  let base =
    branches.find((b) => isBaseName(b.name)) ??
    [...branches].sort(
      (a, b) => ancestors(b.commit).size - ancestors(a.commit).size
    )[0];
  const baseTip = base.commit;
  const baseAnc = ancestors(baseTip);

  // ¿La rama está sobre el tronco de la base? (mismo commit o por detrás)
  const onMainline = (tip: string) => tip === baseTip || baseAnc.has(tip);

  for (const b of branches) {
    if (b.name === base.name) {
      result.set(b.name, null);
      continue;
    }

    if (onMainline(b.commit)) {
      result.set(b.name, base.name);
      continue;
    }

    // Rama divergente: buscar la rama divergente más cercana como padre.
    const anc = ancestors(b.commit);
    const candidates = branches.filter(
      (a) =>
        a.name !== b.name &&
        a.name !== base.name &&
        !onMainline(a.commit) &&
        anc.has(a.commit)
    );

    let parent: Branch | null = null;
    for (const a of candidates) {
      const isAncestorOfAnother = candidates.some(
        (c) => c.name !== a.name && ancestors(c.commit).has(a.commit)
      );
      if (!isAncestorOfAnother) {
        parent = a;
        break;
      }
    }
    result.set(b.name, parent ? parent.name : base.name);
  }

  return { parents: result, base: base.name };
}

function layout(
  branches: Branch[],
  parents: Map<string, string | null>
): { nodes: Map<string, FlowNode>; width: number; height: number } {
  const depthMemo = new Map<string, number>();
  function depthOf(name: string, seen = new Set<string>()): number {
    const cached = depthMemo.get(name);
    if (cached !== undefined) return cached;
    if (seen.has(name)) return 0;
    seen.add(name);
    const parent = parents.get(name) ?? null;
    const d = parent ? depthOf(parent, seen) + 1 : 0;
    depthMemo.set(name, d);
    return d;
  }

  const byDepth = new Map<number, Branch[]>();
  let maxDepth = 0;
  for (const b of branches) {
    const d = depthOf(b.name);
    maxDepth = Math.max(maxDepth, d);
    const arr = byDepth.get(d) ?? [];
    arr.push(b);
    byDepth.set(d, arr);
  }

  const nodes = new Map<string, FlowNode>();
  let maxRows = 0;
  for (const [d, arr] of byDepth) {
    arr.sort((a, b) => {
      if (isBaseName(a.name) !== isBaseName(b.name)) return isBaseName(a.name) ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    maxRows = Math.max(maxRows, arr.length);
    arr.forEach((b, i) => {
      nodes.set(b.name, {
        branch: b,
        depth: d,
        x: PAD + d * COL_W,
        y: PAD + i * ROW_H,
      });
    });
  }

  return {
    nodes,
    width: PAD * 2 + maxDepth * COL_W + NODE_W,
    height: PAD * 2 + Math.max(1, maxRows) * ROW_H,
  };
}

export function BranchFlow() {
  const { service, refresh, refreshKey } = useGit();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [commits, setCommits] = useState<CommitNode[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const [b, c] = await Promise.all([
          service.listBranches(),
          service.getCommitGraph(400),
        ]);
        if (cancelled) return;
        setBranches(b.filter((br) => !br.isRemote));
        setCommits(c);
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [service, refreshKey]);

  const { nodes, width, height, edges } = useMemo(() => {
    const { parents } = computeParents(branches, commits);
    const l = layout(branches, parents);
    const e: { from: string; to: string }[] = [];
    for (const [name, parent] of parents) {
      if (parent && l.nodes.has(parent) && l.nodes.has(name)) {
        e.push({ from: parent, to: name });
      }
    }
    return { ...l, edges: e };
  }, [branches, commits]);

  const current = branches.find((b) => b.current)?.name ?? null;
  const selectedNode = selected ? nodes.get(selected) ?? null : null;

  async function run(label: string, action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await action();
      setInfo(label);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  function selectNode(name: string) {
    setSelected(name);
    setNewName(`${name.split("/")[0]}/nueva`);
    setInfo(null);
    setError(null);
  }

  return (
    <section style={shell}>
      <div style={headRow}>
        <div>
          <h2 style={title}>Flujo de ramas</h2>
          <p style={hint}>
            Clic en un nodo → crear rama, ir a ella (checkout) o mergear.
          </p>
        </div>
        <div style={legend}>
          <span style={legendDot(t.accent)} /> actual
          <span style={legendDot("#e6a800")} /> base
          <span style={legendDot("#333")} /> rama
        </div>
      </div>

      {error && (
        <p role="alert" style={{ color: t.danger, fontSize: "0.85rem", margin: "0 0 0.5rem" }}>
          {error}
        </p>
      )}
      {info && (
        <p style={{ color: t.ok, fontSize: "0.85rem", margin: "0 0 0.5rem" }}>{info}</p>
      )}
      {loading && <p style={{ color: t.textMuted }}>Cargando…</p>}

      {!loading && branches.length === 0 && (
        <p style={{ color: t.textMuted }}>No hay ramas.</p>
      )}

      {!loading && branches.length > 0 && (
        <div className="panel-scroll" style={{ maxHeight: "min(60vh, 520px)" }}>
          <div style={{ position: "relative", width, height, minWidth: "100%" }}>
            <svg
              width={width}
              height={height}
              style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
              aria-hidden
            >
              {edges.map((e) => {
                const a = nodes.get(e.from);
                const b = nodes.get(e.to);
                if (!a || !b) return null;
                const x1 = a.x + NODE_W;
                const y1 = a.y + NODE_H / 2;
                const x2 = b.x;
                const y2 = b.y + NODE_H / 2;
                const mx = (x1 + x2) / 2;
                return (
                  <path
                    key={`${e.from}->${e.to}`}
                    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={t.accent}
                    strokeOpacity={0.5}
                    strokeWidth={2.5}
                  />
                );
              })}
            </svg>

            {[...nodes.values()].map((node) => {
              const isCurrent = node.branch.name === current;
              const isBase = isBaseName(node.branch.name);
              const isSelected = node.branch.name === selected;
              return (
                <button
                  key={node.branch.name}
                  type="button"
                  onClick={() => selectNode(node.branch.name)}
                  style={{
                    ...nodeBtn,
                    left: node.x,
                    top: node.y,
                    width: NODE_W,
                    height: NODE_H,
                    background: isCurrent
                      ? t.accent
                      : isBase
                        ? "linear-gradient(135deg, #3a2f0a, #1a1a1a)"
                        : t.bgElevated,
                    color: isCurrent ? "#fff" : t.text,
                    borderColor: isSelected ? "#fff" : isCurrent ? t.accent : t.line,
                    boxShadow: isSelected ? `0 0 0 2px ${t.accent}` : "none",
                  }}
                  title={node.branch.name}
                >
                  <span style={nodeName}>{node.branch.name}</span>
                  <span
                    style={{
                      fontSize: "0.62rem",
                      color: isCurrent ? "#fff" : t.accent,
                    }}
                  >
                    {node.branch.commit.slice(0, 7)}
                    {isCurrent ? " · actual" : ""}
                  </span>
                </button>
              );
            })}

            {selectedNode && (
              <div
                style={{
                  ...card,
                  left: Math.min(selectedNode.x + NODE_W + 14, width - 12),
                  top: selectedNode.y,
                }}
              >
                <div style={cardTitle}>{selectedNode.branch.name}</div>
                <button
                  type="button"
                  disabled={busy || selectedNode.branch.name === current}
                  style={cardPrimary}
                  onClick={() =>
                    void run(`Estás en ${selectedNode.branch.name}`, () =>
                      service.checkout(selectedNode.branch.name)
                    )
                  }
                >
                  {selectedNode.branch.name === current
                    ? "Rama actual"
                    : "Ir a esta rama"}
                </button>

                <div style={{ display: "grid", gap: "0.3rem" }}>
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="nombre/rama-nueva"
                    style={cardInput}
                  />
                  <button
                    type="button"
                    disabled={busy || !newName.trim()}
                    style={cardaccent}
                    onClick={() =>
                      void run(
                        `Rama ${newName.trim()} creada desde ${selectedNode.branch.name}`,
                        async () => {
                          await service.createBranch(
                            newName.trim(),
                            selectedNode.branch.name
                          );
                          setNewName("");
                        }
                      )
                    }
                  >
                    + Crear rama desde aquí
                  </button>
                </div>

                {selectedNode.branch.name !== current && current && (
                  <button
                    type="button"
                    disabled={busy}
                    style={cardGhost}
                    onClick={() =>
                      void run(
                        `Merge de ${selectedNode.branch.name} en ${current}`,
                        async () => {
                          const r = await service.merge(selectedNode.branch.name);
                          if (!r.success) {
                            throw new Error(
                              r.message +
                                (r.conflicts?.length
                                  ? `: ${r.conflicts.join(", ")}`
                                  : "")
                            );
                          }
                        }
                      )
                    }
                  >
                    Merge en {current}
                  </button>
                )}

                <button
                  type="button"
                  style={cardClose}
                  onClick={() => setSelected(null)}
                >
                  Cerrar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

const shell: CSSProperties = {
  background: t.bgPanel,
  border: `1px solid ${t.line}`,
  borderTop: `3px solid ${t.accent}`,
  padding: "1.1rem 1rem 1.25rem",
  fontFamily: t.fontBody,
  color: t.text,
};

const headRow: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "1rem",
  flexWrap: "wrap",
  marginBottom: "0.75rem",
};

const title: CSSProperties = {
  margin: 0,
  fontFamily: t.fontDisplay,
  fontSize: "1.3rem",
  color: t.accent,
};

const hint: CSSProperties = {
  margin: "0.2rem 0 0",
  fontSize: "0.8rem",
  color: t.textMuted,
};

const legend: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.35rem",
  fontSize: "0.72rem",
  color: t.textMuted,
};

function legendDot(color: string): CSSProperties {
  return {
    width: 9,
    height: 9,
    borderRadius: "50%",
    background: color,
    display: "inline-block",
    marginLeft: "0.5rem",
  };
}

const nodeBtn: CSSProperties = {
  position: "absolute",
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "flex-start",
  gap: "0.1rem",
  padding: "0 0.6rem",
  border: "1px solid",
  cursor: "pointer",
  fontFamily: t.fontBody,
  textAlign: "left",
  overflow: "hidden",
};

const nodeName: CSSProperties = {
  fontWeight: 700,
  fontSize: "0.82rem",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  maxWidth: "100%",
};

const card: CSSProperties = {
  position: "absolute",
  zIndex: 5,
  width: 210,
  display: "grid",
  gap: "0.45rem",
  padding: "0.7rem",
  background: t.bgElevated,
  border: `1px solid ${t.line}`,
  borderLeft: `3px solid ${t.accent}`,
  boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
};

const cardTitle: CSSProperties = {
  fontFamily: t.fontDisplay,
  fontWeight: 700,
  color: t.accent,
  fontSize: "0.95rem",
  wordBreak: "break-all",
};

const cardPrimary: CSSProperties = {
  border: "none",
  background: t.bgHover,
  color: t.accent,
  borderBottom: `2px solid ${t.accent}`,
  fontWeight: 700,
  fontSize: "0.8rem",
  padding: "0.5rem",
  cursor: "pointer",
};

const cardInput: CSSProperties = {
  padding: "0.45rem 0.55rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  color: t.text,
  fontSize: "0.8rem",
};

const cardaccent: CSSProperties = {
  border: "none",
  background: t.accent,
  color: "#fff",
  fontWeight: 700,
  fontSize: "0.8rem",
  padding: "0.45rem",
  cursor: "pointer",
};

const cardGhost: CSSProperties = {
  border: `1px solid ${t.line}`,
  background: "transparent",
  color: t.accent,
  fontSize: "0.8rem",
  padding: "0.4rem",
  cursor: "pointer",
};

const cardClose: CSSProperties = {
  border: "none",
  background: "transparent",
  color: t.textMuted,
  fontSize: "0.75rem",
  cursor: "pointer",
  justifySelf: "end",
};
