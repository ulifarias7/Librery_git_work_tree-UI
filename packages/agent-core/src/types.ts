// Tipos de dominio de @librery/agent-core (orquestación de agentes sobre git-core)
import type { IGitService, MergeResult } from "@librery/git-core";

export type AgentStatus = "working" | "idle" | "blocked" | "review";

export interface Agent {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
}

export interface Workspace {
  id: string;
  agentId: string;
  /** Rama dedicada del agente, ej. "agent/front" */
  branch: string;
  /** Directorio del git worktree aislado de este workspace */
  worktreePath: string;
  /** Rama desde la que se forkeó (ej. "main") */
  baseRef: string;
  createdAt: string;
}

export type TaskStatus = "pending" | "in-progress" | "done";

export interface Task {
  id: string;
  workspaceId: string;
  prompt: string;
  status: TaskStatus;
}

export interface ConflictReport {
  ok: boolean;
  /** Ramas que se pudieron simular-mergear sin problema, en orden */
  mergedBefore: string[];
  /** Rama que produjo conflicto al simular el merge (null si ok=true) */
  conflictingBranch: string | null;
  /** Archivos en conflicto detectados en la simulación */
  conflicts: string[];
}

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ReviewGate {
  id: string;
  integrationBranch: string;
  targetBranch: string;
  diff: string;
  status: ReviewStatus;
  createdAt: string;
}

/** Fábrica de GitService para poder inyectar dobles de test o apuntar a otro repoPath/worktree. */
export type GitServiceFactory = (repoPath: string) => IGitService;

export class AgentCoreError extends Error {
  constructor(
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = "AgentCoreError";
  }
}

export type { IGitService, MergeResult };
