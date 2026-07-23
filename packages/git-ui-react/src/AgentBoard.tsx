import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Agent, ConflictReport, ReviewGate, Workspace } from "@librery/agent-core";
import { useAgents } from "./hooks/useAgents.js";
import { useGit } from "./hooks/useGit.js";
import { theme as t } from "./theme.js";

const ROLES = ["front", "back", "qa", "docs"] as const;

const STATUS_LABEL: Record<Agent["status"], string> = {
  idle: "idle",
  working: "trabajando",
  blocked: "bloqueado",
  review: "en revisión",
};

function makeId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "agent"}-${Math.random().toString(36).slice(2, 7)}`;
}

interface AgentCardProps {
  agent: Agent;
  workspace: Workspace | undefined;
  isCurrent: boolean;
  busy: boolean;
  onClose: () => void;
}

function AgentCard({ agent, workspace, isCurrent, busy, onClose }: AgentCardProps) {
  const draggable = Boolean(workspace);
  return (
    <li
      draggable={draggable}
      onDragStart={(e) => {
        if (!workspace) return;
        e.dataTransfer.setData("text/librery-branch", workspace.branch);
        e.dataTransfer.effectAllowed = "copy";
      }}
      style={{
        ...cardStyle,
        borderColor: isCurrent ? t.currentText : t.agentCyanSoft,
        cursor: draggable ? "grab" : "default",
        opacity: busy ? 0.6 : 1,
      }}
      title={draggable ? "Arrastrá esta tarjeta a la zona de integración" : undefined}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <span style={{ fontSize: "1rem" }} aria-hidden>
          🤖
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <strong style={{ color: t.text, fontSize: "0.85rem" }}>{agent.name}</strong>
          <div style={{ color: t.textMuted, fontSize: "0.7rem" }}>{agent.role}</div>
        </div>
        <span
          style={{
            ...statusPill,
            background: isCurrent ? t.currentBg : t.agentCyanSoft,
            color: isCurrent ? t.currentText : t.agentCyanText,
          }}
        >
          {isCurrent ? "acá parado" : STATUS_LABEL[agent.status]}
        </span>
      </div>
      {workspace && (
        <div
          style={{
            marginTop: "0.4rem",
            fontSize: "0.72rem",
            color: t.agentCyanText,
            fontFamily: "monospace",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={workspace.worktreePath}
        >
          {workspace.branch}
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.4rem" }}>
        <button type="button" disabled={busy} onClick={onClose} style={btnGhost}>
          Cerrar workspace
        </button>
      </div>
    </li>
  );
}

/**
 * Tablero de orquestación de agentes: crear workspaces (fork de rama + worktree
 * aislado), arrastrar un agente sobre la zona de integración para mergearlo a
 * `pre`, verificar conflictos cruzados antes de tocar nada real, y pedir/aprobar
 * la revisión final antes de mergear a la rama destino (ej. main).
 */
export function AgentBoard() {
  const { service, refresh, refreshKey } = useAgents();
  const { service: gitService, refresh: refreshGit } = useGit();

  const [agents, setAgents] = useState<Agent[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentBranch, setCurrentBranch] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [role, setRole] = useState<string>(ROLES[0]);
  const [baseRef, setBaseRef] = useState("");
  const [baseRefTouched, setBaseRefTouched] = useState(false);

  const [integrationBranch, setIntegrationBranch] = useState("pre");
  const [targetBranch, setTargetBranch] = useState("");
  const [targetBranchTouched, setTargetBranchTouched] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [report, setReport] = useState<ConflictReport | null>(null);
  const [gate, setGate] = useState<ReviewGate | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [a, w, branch] = await Promise.all([
          service.listAgents(),
          service.listWorkspaces(),
          gitService.getCurrentBranch().catch(() => null),
        ]);
        if (!cancelled) {
          setAgents(a);
          setWorkspaces(w);
          setCurrentBranch(branch);
          setError(null);
          // Auto-detecta la rama base real del repo (ej. "master" en vez de asumir "main"),
          // pero sin pisar lo que el usuario ya haya tipeado a mano.
          if (branch) {
            setBaseRef((prev) => (baseRefTouched || prev ? prev : branch));
            setTargetBranch((prev) => (targetBranchTouched || prev ? prev : branch));
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [service, gitService, refreshKey]);

  const workspaceByAgent = useMemo(() => {
    const map = new Map<string, Workspace>();
    for (const w of workspaces) map.set(w.agentId, w);
    return map;
  }, [workspaces]);

  const createAgentWorkspace = useCallback(async () => {
    if (!name.trim() || !baseRef.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const agent = await service.registerAgent({ id: makeId(name), name: name.trim(), role });
      await service.createWorkspace(agent.id, baseRef.trim());
      setName("");
      refresh();
      refreshGit();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [name, role, baseRef, service, refresh, refreshGit]);

  const closeWorkspace = useCallback(
    async (workspaceId: string) => {
      setBusy(true);
      setError(null);
      try {
        await service.closeWorkspace(workspaceId, true);
        refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(false);
      }
    },
    [service, refresh]
  );

  const checkConflicts = useCallback(async () => {
    if (workspaces.length === 0) return;
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const result = await service.checkCrossAgentConflicts(
        workspaces.map((w) => w.branch),
        baseRef.trim() || "main"
      );
      setReport(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [workspaces, baseRef, service]);

  const createIntegration = useCallback(async () => {
    if (!integrationBranch.trim() || !baseRef.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await service.createIntegrationBranch(integrationBranch.trim(), baseRef.trim());
      refreshGit();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [integrationBranch, baseRef, service, refreshGit]);

  const mergeBranchIntoIntegration = useCallback(
    async (branch: string) => {
      setBusy(true);
      setError(null);
      try {
        const result = await service.mergeWorkspaceIntoIntegration(
          branch,
          integrationBranch.trim() || "pre"
        );
        if (!result.success) {
          setError(
            `Conflicto al mergear ${branch}: ${(result.conflicts ?? []).join(", ") || "ver git status"}`
          );
        }
        refresh();
        refreshGit();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(false);
      }
    },
    [integrationBranch, service, refresh, refreshGit]
  );

  const requestReview = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const g = await service.requestReview(
        integrationBranch.trim() || "pre",
        targetBranch.trim() || "main"
      );
      setGate(g);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [integrationBranch, targetBranch, service]);

  const approve = useCallback(async () => {
    if (!gate) return;
    setBusy(true);
    setError(null);
    try {
      const result = await service.approveAndMerge(gate.id);
      if (!result.success) {
        setError(`No se pudo mergear a ${gate.targetBranch}: revisar conflictos`);
      } else {
        setGate(null);
      }
      refresh();
      refreshGit();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [gate, service, refresh, refreshGit]);

  return (
    <section style={shell}>
      <div style={headRow}>
        <strong style={title}>🤖 Agentes</strong>
        <span style={hint}>fork + worktree aislado por agente · arrastrá para integrar</span>
      </div>

      {error && (
        <p role="alert" style={{ color: t.danger, fontSize: "0.8rem", margin: "0.4rem 0" }}>
          {error}
        </p>
      )}

      <div style={grid}>
        {/* Columna: agentes */}
        <div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.5rem" }}>
            {agents.length === 0 && (
              <li style={{ color: t.textMuted, fontSize: "0.8rem" }}>Sin agentes todavía.</li>
            )}
            {agents.map((agent) => {
              const ws = workspaceByAgent.get(agent.id);
              return (
                <AgentCard
                  key={agent.id}
                  agent={agent}
                  workspace={ws}
                  isCurrent={Boolean(ws && ws.branch === currentBranch)}
                  busy={busy}
                  onClose={() => ws && void closeWorkspace(ws.id)}
                />
              );
            })}
          </ul>

          <div style={{ ...formRow, marginTop: "0.6rem" }}>
            <input
              placeholder="nombre del agente (ej. agente-front)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
            />
            <select value={role} onChange={(e) => setRole(e.target.value)} style={inputStyle}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              placeholder="rama base (ej. main)"
              value={baseRef}
              onChange={(e) => {
                setBaseRefTouched(true);
                setBaseRef(e.target.value);
              }}
              style={inputStyle}
            />
            <button
              type="button"
              disabled={busy || !name.trim()}
              onClick={() => void createAgentWorkspace()}
              style={btnAccent}
            >
              + Nuevo agente
            </button>
          </div>
        </div>

        {/* Columna: integración */}
        <div>
          <div style={formRow}>
            <input
              placeholder="rama de integración (ej. pre)"
              value={integrationBranch}
              onChange={(e) => setIntegrationBranch(e.target.value)}
              style={inputStyle}
            />
            <button type="button" disabled={busy} onClick={() => void createIntegration()} style={btnGhost}>
              Crear rama
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const branch = e.dataTransfer.getData("text/librery-branch");
              if (branch) void mergeBranchIntoIntegration(branch);
            }}
            style={{
              ...dropZone,
              borderColor: dragOver ? t.agentCyan : t.agentCyanSoft,
              background: dragOver ? t.agentCyanSoft : "transparent",
            }}
          >
            Arrastrá una tarjeta de agente aquí para mergearla a{" "}
            <strong style={{ color: t.agentCyanText }}>{integrationBranch || "pre"}</strong>
          </div>

          <button
            type="button"
            disabled={busy || workspaces.length === 0}
            onClick={() => void checkConflicts()}
            style={{ ...btnGhost, marginTop: "0.5rem", width: "100%" }}
          >
            Verificar conflictos cruzados (sandbox, no toca nada real)
          </button>

          {report && (
            <div style={reportBox}>
              {report.ok ? (
                <span style={{ color: t.ok }}>
                  ✓ Sin conflictos entre {report.mergedBefore.join(", ") || "las ramas evaluadas"}
                </span>
              ) : (
                <span style={{ color: t.danger }}>
                  ✗ {report.conflictingBranch} chocaría en: {report.conflicts.join(", ")}
                </span>
              )}
            </div>
          )}

          <div style={{ ...formRow, marginTop: "0.7rem" }}>
            <input
              placeholder="rama destino (ej. main)"
              value={targetBranch}
              onChange={(e) => {
                setTargetBranchTouched(true);
                setTargetBranch(e.target.value);
              }}
              style={inputStyle}
            />
            <button type="button" disabled={busy} onClick={() => void requestReview()} style={btnGhost}>
              Solicitar revisión
            </button>
          </div>

          {gate && (
            <div style={reviewBox}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ color: t.text, fontSize: "0.8rem" }}>
                  Diff {gate.integrationBranch} → {gate.targetBranch}
                </strong>
                <button type="button" disabled={busy} onClick={() => void approve()} style={btnAccent}>
                  ✓ Aprobar y mergear a {gate.targetBranch}
                </button>
              </div>
              <pre style={diffPre}>{gate.diff}</pre>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const shell: CSSProperties = {
  background: t.bgPanel,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "10px",
  padding: "0.85rem",
  color: t.text,
  fontFamily: t.fontBody,
};

const headRow: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  gap: "0.6rem",
  marginBottom: "0.6rem",
  flexWrap: "wrap",
};

const title: CSSProperties = {
  fontFamily: t.fontDisplay,
  fontSize: "0.95rem",
};

const hint: CSSProperties = {
  color: t.textMuted,
  fontSize: "0.72rem",
};

const grid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  gap: "1rem",
};

const cardStyle: CSSProperties = {
  border: "1px solid",
  borderRadius: "10px",
  padding: "0.5rem 0.6rem",
  background: t.bgElevated,
};

const statusPill: CSSProperties = {
  fontSize: "0.65rem",
  fontWeight: 700,
  padding: "0.15rem 0.5rem",
  borderRadius: "999px",
  whiteSpace: "nowrap",
};

const formRow: CSSProperties = {
  display: "grid",
  gap: "0.35rem",
};

const inputStyle: CSSProperties = {
  padding: "0.45rem 0.6rem",
  background: t.bg,
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "8px",
  color: t.text,
  fontFamily: t.fontBody,
};

const btnAccent: CSSProperties = {
  border: "none",
  borderRadius: "8px",
  background: t.accentDeep,
  color: "#fff",
  fontWeight: 700,
  padding: "0.5rem 0.85rem",
  cursor: "pointer",
};

const btnGhost: CSSProperties = {
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "8px",
  background: "transparent",
  color: t.textMuted,
  padding: "0.4rem 0.7rem",
  cursor: "pointer",
  fontSize: "0.75rem",
};

const dropZone: CSSProperties = {
  marginTop: "0.5rem",
  border: "2px dashed",
  borderRadius: "10px",
  padding: "1.1rem 0.75rem",
  textAlign: "center",
  fontSize: "0.78rem",
  color: t.textMuted,
  transition: "background 0.15s, border-color 0.15s",
};

const reportBox: CSSProperties = {
  marginTop: "0.5rem",
  fontSize: "0.78rem",
  padding: "0.5rem 0.6rem",
  borderRadius: "8px",
  background: t.bgElevated,
};

const reviewBox: CSSProperties = {
  marginTop: "0.6rem",
  border: `1px solid ${t.lineSoft}`,
  borderRadius: "8px",
  padding: "0.6rem",
  background: t.bg,
};

const diffPre: CSSProperties = {
  margin: "0.5rem 0 0",
  maxHeight: 220,
  overflow: "auto",
  fontSize: "0.72rem",
  lineHeight: 1.4,
  color: t.text,
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
};
