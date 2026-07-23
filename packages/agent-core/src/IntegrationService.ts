import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { GitService } from "@librery/git-core";
import type { IGitService, MergeResult } from "@librery/git-core";
import type { ConflictReport, GitServiceFactory, ReviewGate } from "./types.js";
import { AgentCoreError } from "./types.js";

export interface IntegrationServiceOptions {
  /** Repo principal, donde vive la rama de integración (ej. "pre") y el target final (ej. "main"). */
  repoPath: string;
  gitServiceFactory?: GitServiceFactory;
}

/**
 * Orquesta la integración del trabajo de varios agentes:
 *  1) pre-check de conflictos cruzados ANTES de tocar nada real (worktree descartable),
 *  2) merge de cada workspace a la rama de integración,
 *  3) gate de revisión (diff obligatorio) antes de mergear la integración al target final.
 */
export class IntegrationService {
  private readonly gitServiceFactory: GitServiceFactory;
  private readonly repoGit: IGitService;
  private reviews = new Map<string, ReviewGate>();

  constructor(options: IntegrationServiceOptions) {
    this.gitServiceFactory = options.gitServiceFactory ?? ((p: string) => new GitService(p));
    this.repoGit = this.gitServiceFactory(options.repoPath);
  }

  async createIntegrationBranch(name: string, baseRef: string): Promise<void> {
    const branches = await this.repoGit.listBranches();
    const exists = branches.some((b) => !b.isRemote && b.name === name);
    if (!exists) {
      await this.repoGit.createBranch(name, baseRef);
    }
  }

  /**
   * Simula el merge secuencial de `branches` sobre `baseRef` en un worktree DESCARTABLE
   * (detached, en el directorio temporal del sistema), sin tocar ninguna rama ni
   * worktree real. Devuelve en qué rama (si alguna) chocarían entre sí.
   */
  async checkCrossAgentConflicts(
    branches: string[],
    baseRef: string
  ): Promise<ConflictReport> {
    const scratchPath = join(tmpdir(), `librery-check-${randomUUID()}`);
    await this.repoGit.addWorktree(scratchPath, baseRef, { detach: true });
    const scratchGit = this.gitServiceFactory(scratchPath);

    try {
      const mergedBefore: string[] = [];
      for (const branch of branches) {
        const result = await scratchGit.merge(branch);
        if (!result.success) {
          await scratchGit.abortMerge().catch(() => undefined);
          return {
            ok: false,
            mergedBefore,
            conflictingBranch: branch,
            conflicts: result.conflicts ?? [],
          };
        }
        mergedBefore.push(branch);
      }
      return { ok: true, mergedBefore, conflictingBranch: null, conflicts: [] };
    } finally {
      await this.repoGit.removeWorktree(scratchPath, true).catch(() => undefined);
    }
  }

  /** Mergea la rama de un workspace de agente sobre la rama de integración (ej. "pre"). */
  async mergeWorkspaceIntoIntegration(
    workspaceBranch: string,
    integrationBranch: string
  ): Promise<MergeResult> {
    await this.repoGit.checkout(integrationBranch);
    return this.repoGit.merge(workspaceBranch);
  }

  /** Gate obligatorio: genera el diff completo integración→target y lo deja pendiente de aprobación. */
  async requestReview(
    integrationBranch: string,
    targetBranch: string
  ): Promise<ReviewGate> {
    const diff = await this.repoGit.getBranchDiff(targetBranch, integrationBranch);
    const gate: ReviewGate = {
      id: randomUUID(),
      integrationBranch,
      targetBranch,
      diff,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    this.reviews.set(gate.id, gate);
    return gate;
  }

  getReview(reviewId: string): ReviewGate {
    const gate = this.reviews.get(reviewId);
    if (!gate) throw new AgentCoreError(`Review no encontrada: ${reviewId}`);
    return gate;
  }

  rejectReview(reviewId: string): ReviewGate {
    const gate = this.getReview(reviewId);
    const updated: ReviewGate = { ...gate, status: "rejected" };
    this.reviews.set(reviewId, updated);
    return updated;
  }

  /** Sólo permite mergear si la review fue pedida y sigue pendiente (gate explícito). */
  async approveAndMerge(reviewId: string): Promise<MergeResult> {
    const gate = this.getReview(reviewId);
    if (gate.status !== "pending") {
      throw new AgentCoreError(
        `La review ${reviewId} no está pendiente (estado: ${gate.status})`
      );
    }
    await this.repoGit.checkout(gate.targetBranch);
    const result = await this.repoGit.merge(gate.integrationBranch);
    if (result.success) {
      this.reviews.set(reviewId, { ...gate, status: "approved" });
    }
    return result;
  }
}
