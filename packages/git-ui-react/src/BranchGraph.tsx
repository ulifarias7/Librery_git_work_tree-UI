import { useEffect, useMemo, useState } from "react";
import {
  Gitgraph,
  templateExtend,
  TemplateName,
} from "@gitgraph/react";
import type { Branch, CommitNode } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { ContextMenu } from "./ContextMenu.js";

const graphTemplate = templateExtend(TemplateName.Metro, {
  colors: ["#084a8c", "#0b6bcb", "#4fc3f7", "#ffc933", "#e6a800"],
  branch: {
    lineWidth: 3,
    spacing: 28,
    label: {
      display: true,
      bgColor: "#dff4ff",
      color: "#084a8c",
      borderRadius: 0,
      font: "600 11px Outfit, sans-serif",
    },
  },
  commit: {
    spacing: 46,
    dot: {
      size: 8,
      strokeWidth: 0,
    },
    message: {
      displayAuthor: false,
      displayHash: true,
      font: "500 13px Outfit, sans-serif",
      color: "#071525",
    },
  },
});

export function BranchGraph({ limit = 40 }: { limit?: number }) {
  const { service, refreshKey } = useGit();
  const [commits, setCommits] = useState<CommitNode[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [currentBranch, setCurrentBranch] = useState("main");
  const [selected, setSelected] = useState<CommitNode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [graph, branchList, current] = await Promise.all([
          service.getCommitGraph(limit),
          service.listBranches(),
          service.getCurrentBranch(),
        ]);
        if (cancelled) return;
        setCommits(graph);
        setBranches(branchList);
        setCurrentBranch(current || "main");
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
  }, [service, refreshKey, limit]);

  const chronological = useMemo(
    () => [...commits].reverse(),
    [commits]
  );

  const byHash = useMemo(() => {
    const map = new Map<string, CommitNode>();
    for (const c of commits) {
      map.set(c.hash, c);
      map.set(c.shortHash, c);
    }
    return map;
  }, [commits]);

  return (
    <section
      style={{
        background: "rgba(255,255,255,0.88)",
        border: "1px solid rgba(8, 74, 140, 0.14)",
        borderTop: "3px solid #084a8c",
        padding: "1.1rem 1rem 1.25rem",
        fontFamily: '"Outfit", system-ui, sans-serif',
        color: "#071525",
        minHeight: 320,
      }}
    >
      <h2
        style={{
          margin: "0 0 0.85rem",
          fontFamily: '"Syne", sans-serif',
          fontWeight: 700,
          fontSize: "1.35rem",
          letterSpacing: "-0.03em",
          color: "#084a8c",
        }}
      >
        Grafo de ramas
      </h2>

      {loading && (
        <p style={{ color: "#1e3a5f", margin: 0 }}>Cargando historial…</p>
      )}

      {error && (
        <p role="alert" style={{ color: "#c81e4a", margin: "0 0 0.75rem" }}>
          {error}
        </p>
      )}

      {!loading && !error && chronological.length === 0 && (
        <p style={{ color: "#1e3a5f", margin: 0 }}>
          No hay commits en este repositorio.
        </p>
      )}

      {!loading && chronological.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <Gitgraph
            key={`${refreshKey}-${currentBranch}-${chronological.length}`}
            options={{ template: graphTemplate }}
          >
            {(gitgraph) => {
              const branch = gitgraph.branch(currentBranch || "main");
              for (const node of chronological) {
                const tag =
                  node.refs.find((r) => r !== currentBranch) ??
                  (node.refs[0] || undefined);
                branch.commit({
                  subject: node.message,
                  hash: node.shortHash,
                  tag,
                  onClick: (commit) => {
                    const found =
                      byHash.get(commit.hash) ||
                      byHash.get(String(commit.hash).slice(0, 7)) ||
                      node;
                    setSelected(found);
                  },
                });
              }
            }}
          </Gitgraph>
        </div>
      )}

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
