import type { CSSProperties } from "react";
import type { Branch } from "@librery/git-core";
import { theme as t } from "./theme.js";

interface BranchTreeNode {
  id: string;
  label: string;
  branch?: Branch;
  children: BranchTreeNode[];
}

function buildBranchTree(branches: Branch[]): BranchTreeNode[] {
  const root: BranchTreeNode[] = [];

  for (const branch of branches) {
    const parts = branch.name.split("/");
    let level = root;
    let pathAcc = "";

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLeaf = i === parts.length - 1;
      pathAcc = pathAcc ? `${pathAcc}/${part}` : part;

      let node = isLeaf
        ? level.find((n) => n.branch?.name === branch.name)
        : level.find((n) => n.label === part && !n.branch);

      if (!node) {
        node = {
          id: isLeaf ? `b:${branch.name}` : `d:${pathAcc}`,
          label: part,
          branch: isLeaf ? branch : undefined,
          children: [],
        };
        level.push(node);
      } else if (isLeaf) {
        node.branch = branch;
      }

      level = node.children;
    }
  }

  const sortNodes = (nodes: BranchTreeNode[]) => {
    nodes.sort((a, b) => {
      if (!!a.branch !== !!b.branch) return a.branch ? 1 : -1;
      return a.label.localeCompare(b.label);
    });
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(root);
  return root;
}

function TreeItem({
  node,
  depth,
  selectedBranch,
  onSelectBranch,
}: {
  node: BranchTreeNode;
  depth: number;
  selectedBranch: string | null;
  onSelectBranch: (name: string | null) => void;
}) {
  const isBranch = Boolean(node.branch);
  const selected = Boolean(node.branch && selectedBranch === node.branch.name);
  const current = Boolean(node.branch?.current);

  return (
    <li style={{ listStyle: "none" }}>
      <button
        type="button"
        onClick={() => {
          if (node.branch) onSelectBranch(node.branch.name);
        }}
        disabled={!isBranch}
        style={{
          ...itemBtn,
          paddingLeft: `${0.55 + depth * 0.85}rem`,
          background: selected ? t.yellowSoft : "transparent",
          borderLeft: selected ? `3px solid ${t.yellow}` : "3px solid transparent",
          color: isBranch ? t.text : t.textMuted,
          cursor: isBranch ? "pointer" : "default",
          fontWeight: isBranch ? 600 : 500,
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            flexShrink: 0,
            background: current ? t.yellow : isBranch ? "#555" : "transparent",
            border: isBranch ? "none" : `1px solid ${t.lineSoft}`,
          }}
          aria-hidden
        />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          {node.label}
          {current ? " · actual" : ""}
        </span>
        {node.branch && (
          <code
            style={{
              fontSize: "0.65rem",
              color: t.yellow,
              marginLeft: "auto",
              flexShrink: 0,
            }}
          >
            {node.branch.commit.slice(0, 7)}
          </code>
        )}
      </button>
      {node.children.length > 0 && (
        <ul style={{ margin: 0, padding: 0 }}>
          {node.children.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedBranch={selectedBranch}
              onSelectBranch={onSelectBranch}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

interface BranchTreeProps {
  branches: Branch[];
  selectedBranch: string | null;
  onSelectBranch: (name: string | null) => void;
}

export function BranchTree({
  branches,
  selectedBranch,
  onSelectBranch,
}: BranchTreeProps) {
  const tree = buildBranchTree(branches);

  return (
    <div style={shell}>
      <div style={head}>
        <span style={title}>Árbol</span>
        <button type="button" style={allBtn} onClick={() => onSelectBranch(null)}>
          Todas
        </button>
      </div>
      <p style={hint}>
        {selectedBranch ? (
          <>
            Commits de <strong style={{ color: t.yellow }}>{selectedBranch}</strong>
          </>
        ) : (
          "Clic en una rama → sus commits"
        )}
      </p>
      <ul style={list}>
        {tree.map((node) => (
          <TreeItem
            key={node.id}
            node={node}
            depth={0}
            selectedBranch={selectedBranch}
            onSelectBranch={onSelectBranch}
          />
        ))}
      </ul>
    </div>
  );
}

const shell: CSSProperties = {
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  maxHeight: "min(52vh, 440px)",
};

const head: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "0.5rem 0.65rem",
  borderBottom: `1px solid ${t.lineSoft}`,
};

const title: CSSProperties = {
  fontSize: "0.68rem",
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: t.yellow,
  fontWeight: 700,
};

const allBtn: CSSProperties = {
  border: `1px solid ${t.line}`,
  background: "transparent",
  color: t.yellow,
  fontSize: "0.68rem",
  padding: "0.2rem 0.4rem",
  cursor: "pointer",
};

const hint: CSSProperties = {
  margin: 0,
  padding: "0.35rem 0.65rem",
  fontSize: "0.72rem",
  color: t.textMuted,
  borderBottom: `1px solid ${t.lineSoft}`,
};

const list: CSSProperties = {
  margin: 0,
  padding: "0.25rem 0",
  overflowY: "auto",
  flex: 1,
};

const itemBtn: CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: "0.45rem",
  border: "none",
  background: "transparent",
  paddingTop: "0.4rem",
  paddingRight: "0.55rem",
  paddingBottom: "0.4rem",
  fontSize: "0.82rem",
  fontFamily: t.fontBody,
  textAlign: "left",
};
