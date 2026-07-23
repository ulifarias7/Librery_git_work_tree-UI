import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Branch } from "@librery/git-core";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

function isAgentBranch(name: string): boolean {
  return name.startsWith("agent/");
}

function shortRemoteName(name: string): string {
  const idx = name.indexOf("/");
  return idx === -1 ? name : name.slice(idx + 1);
}

interface BranchRowProps {
  branch: Branch;
  busy: boolean;
  onClick: () => void;
}

function AheadBehind({ ahead, behind }: { ahead?: number; behind?: number }) {
  if (!ahead && !behind) return null;
  return (
    <span style={badgePill}>
      {Boolean(ahead) && <span>↑{ahead}</span>}
      {Boolean(behind) && <span>↓{behind}</span>}
    </span>
  );
}

function BranchIcon({ branch }: { branch: Branch }) {
  if (branch.isRemote) return <span style={iconStyle}>☁</span>;
  if (isAgentBranch(branch.name)) return <span style={iconStyle}>🤖</span>;
  return <span style={iconStyle}>⑂</span>;
}

function BranchRow({ branch, busy, onClick }: BranchRowProps) {
  const [hovered, setHovered] = useState(false);
  const label = branch.isRemote ? shortRemoteName(branch.name) : branch.name;

  return (
    <li style={{ padding: "0.1rem 0.2rem" }}>
      <button
        type="button"
        disabled={busy}
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          ...rowBtn,
          background: branch.current
            ? t.currentBg
            : hovered
              ? t.agentCyanSoft
              : "transparent",
          color: branch.current ? t.currentText : t.text,
          fontWeight: branch.current ? 700 : 600,
          cursor: busy ? "not-allowed" : "pointer",
        }}
        title={branch.name}
      >
        <BranchIcon branch={branch} />
        <span style={rowLabel}>{label}</span>
        <AheadBehind ahead={branch.ahead} behind={branch.behind} />
      </button>
    </li>
  );
}

interface CreateFormProps {
  placeholder: string;
  onCreate: (name: string) => void;
  onCancel: () => void;
  busy: boolean;
}

function CreateForm({ placeholder, onCreate, onCancel, busy }: CreateFormProps) {
  const [name, setName] = useState("");
  return (
    <li style={{ padding: "0.4rem 0.55rem" }}>
      <div style={{ display: "flex", gap: "0.3rem" }}>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={placeholder}
          disabled={busy}
          style={createInput}
          onKeyDown={(e) => {
            if (e.key === "Enter" && name.trim()) onCreate(name.trim());
            if (e.key === "Escape") onCancel();
          }}
        />
        <button
          type="button"
          disabled={busy || !name.trim()}
          onClick={() => onCreate(name.trim())}
          style={createConfirm}
        >
          ✓
        </button>
        <button type="button" disabled={busy} onClick={onCancel} style={createCancel}>
          ✕
        </button>
      </div>
    </li>
  );
}

interface GroupProps {
  title: string;
  branches: Branch[];
  busy: boolean;
  onSelect: (branch: Branch) => void;
  creatable?: boolean;
  onCreate?: (name: string) => void;
  emptyLabel?: string;
}

function Group({
  title,
  branches,
  busy,
  onSelect,
  creatable,
  onCreate,
  emptyLabel,
}: GroupProps) {
  const [creating, setCreating] = useState(false);

  if (branches.length === 0 && !creatable) return null;

  return (
    <div style={{ marginBottom: "0.9rem" }}>
      <div style={groupHead}>
        <span>{title}</span>
        {creatable && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            disabled={busy}
            style={plusBtn}
            title="Crear rama"
          >
            +
          </button>
        )}
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {branches.length === 0 && emptyLabel && (
          <li style={{ padding: "0.35rem 0.55rem", fontSize: "0.78rem", color: t.textMuted }}>
            {emptyLabel}
          </li>
        )}
        {branches.map((b) => (
          <BranchRow key={b.name} branch={b} busy={busy} onClick={() => onSelect(b)} />
        ))}
        {creating && onCreate && (
          <CreateForm
            placeholder="nombre-rama"
            busy={busy}
            onCreate={(name) => {
              onCreate(name);
              setCreating(false);
            }}
            onCancel={() => setCreating(false)}
          />
        )}
      </ul>
    </div>
  );
}

export function BranchSidebar() {
  const { service, refresh, refreshKey } = useGit();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const list = await service.listBranches();
        if (!cancelled) {
          setBranches(list);
          setError(null);
        }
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

  const current = branches.find((b) => b.current) ?? null;

  const { agent, local, remote } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const match = (b: Branch) => !q || b.name.toLowerCase().includes(q);
    const localAll = branches.filter((b) => !b.isRemote);
    return {
      agent: localAll.filter((b) => isAgentBranch(b.name)).filter(match),
      local: localAll.filter((b) => !isAgentBranch(b.name)).filter(match),
      remote: branches.filter((b) => b.isRemote).filter(match),
    };
  }, [branches, search]);

  async function checkout(branch: Branch) {
    if (branch.current || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (branch.isRemote) {
        await service.checkout(shortRemoteName(branch.name));
      } else {
        await service.checkout(branch.name);
      }
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function createBranch(name: string, group: "agent" | "local") {
    setBusy(true);
    setError(null);
    try {
      const full = group === "agent" && !name.includes("/") ? `agent/${name}` : name;
      await service.createBranch(full, current?.name ?? "HEAD");
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside style={shell}>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar rama…"
        style={searchInput}
        aria-label="Buscar ramas"
      />

      {error && (
        <p role="alert" style={{ color: t.danger, fontSize: "0.78rem", margin: "0.5rem 0" }}>
          {error}
        </p>
      )}
      {loading && <p style={{ color: t.textMuted, fontSize: "0.82rem" }}>Cargando…</p>}

      {!loading && (
        <div className="panel-scroll" style={{ flex: 1 }}>
          <Group
            title="LOCAL"
            branches={local}
            busy={busy}
            onSelect={(b) => void checkout(b)}
            creatable
            onCreate={(name) => void createBranch(name, "local")}
            emptyLabel="Sin ramas"
          />
          <Group
            title="AGENTES IA"
            branches={agent}
            busy={busy}
            onSelect={(b) => void checkout(b)}
            creatable
            onCreate={(name) => void createBranch(name, "agent")}
            emptyLabel="Sin agentes"
          />
          <Group
            title="REMOTO · ORIGIN"
            branches={remote}
            busy={busy}
            onSelect={(b) => void checkout(b)}
          />
        </div>
      )}
    </aside>
  );
}

const shell: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  background: t.bgPanel,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "10px",
  padding: "0.75rem 0.6rem",
  fontFamily: t.fontBody,
  color: t.text,
  minWidth: 0,
};

const searchInput: CSSProperties = {
  padding: "0.5rem 0.6rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "8px",
  color: t.text,
  fontSize: "0.8rem",
  marginBottom: "0.6rem",
  outline: "none",
};

const groupHead: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "0.2rem 0.55rem",
  fontSize: "0.65rem",
  fontWeight: 700,
  letterSpacing: "0.1em",
  color: t.textMuted,
  marginBottom: "0.15rem",
};

const plusBtn: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "6px",
  background: "transparent",
  color: t.accent,
  width: "18px",
  height: "18px",
  lineHeight: "16px",
  fontSize: "0.85rem",
  fontWeight: 700,
  cursor: "pointer",
  padding: 0,
};

const rowBtn: CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: "0.5rem",
  border: "none",
  borderRadius: "8px",
  padding: "0.4rem 0.55rem",
  fontFamily: t.fontBody,
  fontSize: "0.86rem",
  textAlign: "left",
};

const rowLabel: CSSProperties = {
  flex: 1,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const iconStyle: CSSProperties = {
  fontSize: "0.85rem",
  flexShrink: 0,
  width: "1.1rem",
  textAlign: "center",
};

const badgePill: CSSProperties = {
  display: "flex",
  gap: "0.25rem",
  fontSize: "0.65rem",
  fontWeight: 700,
  color: t.textMuted,
  background: "rgba(255,255,255,0.07)",
  padding: "0.1rem 0.4rem",
  borderRadius: "999px",
  flexShrink: 0,
};

const createInput: CSSProperties = {
  flex: 1,
  padding: "0.35rem 0.5rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "6px",
  color: t.text,
  fontSize: "0.8rem",
};

const createConfirm: CSSProperties = {
  border: "none",
  borderRadius: "6px",
  background: t.accentDeep,
  color: "#fff",
  fontWeight: 700,
  padding: "0.3rem 0.5rem",
  cursor: "pointer",
};

const createCancel: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "6px",
  background: "transparent",
  color: t.textMuted,
  padding: "0.3rem 0.5rem",
  cursor: "pointer",
};
