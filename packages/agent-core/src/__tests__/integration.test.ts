import { describe, it, expect, afterEach } from "vitest";
import { simpleGit } from "simple-git";
import { WorkspaceService } from "../WorkspaceService.js";
import { IntegrationService } from "../IntegrationService.js";
import type { Agent } from "../types.js";
import { createTempRepo, writeFileIn, type TempRepo } from "./testUtils.js";

async function commitIn(repoPath: string, relPath: string, contents: string, message: string) {
  await writeFileIn(repoPath, relPath, contents);
  const g = simpleGit(repoPath);
  await g.add([relPath]);
  await g.commit(message);
}

describe("IntegrationService", () => {
  let repo: TempRepo;

  afterEach(async () => {
    if (repo) await repo.cleanup();
  });

  it("crea la rama de integración desde la base indicada", async () => {
    repo = await createTempRepo();
    const integration = new IntegrationService({ repoPath: repo.path });

    await integration.createIntegrationBranch("pre", "main");

    const g = simpleGit(repo.path);
    const branches = await g.branch();
    expect(branches.all).toContain("pre");

    // Es idempotente: llamarlo de nuevo no rompe nada.
    await expect(integration.createIntegrationBranch("pre", "main")).resolves.not.toThrow();
  });

  it("detecta que NO hay conflicto cruzado cuando los agentes tocan archivos distintos", async () => {
    repo = await createTempRepo();
    const workspaces = new WorkspaceService({ repoPath: repo.path });
    const integration = new IntegrationService({ repoPath: repo.path });

    const front: Agent = { id: "a1", name: "agente-front", role: "front", status: "idle" };
    const back: Agent = { id: "a2", name: "agente-back", role: "back", status: "idle" };
    const wsFront = await workspaces.createWorkspace(front, "main");
    const wsBack = await workspaces.createWorkspace(back, "main");

    await commitIn(wsFront.worktreePath, "front.txt", "hola front\n", "feat(front): archivo propio");
    await commitIn(wsBack.worktreePath, "back.txt", "hola back\n", "feat(back): archivo propio");

    const report = await integration.checkCrossAgentConflicts(
      [wsFront.branch, wsBack.branch],
      "main"
    );

    expect(report.ok).toBe(true);
    expect(report.conflictingBranch).toBeNull();
    expect(report.mergedBefore).toEqual([wsFront.branch, wsBack.branch]);

    // El pre-check NO debe haber tocado main ni los worktrees reales de los agentes.
    const gMain = simpleGit(repo.path);
    expect((await gMain.status()).current).toBe("main");
    expect((await gMain.status()).isClean()).toBe(true);
  });

  it("detecta conflicto cruzado cuando dos agentes tocan la misma línea del mismo archivo", async () => {
    repo = await createTempRepo();
    const workspaces = new WorkspaceService({ repoPath: repo.path });
    const integration = new IntegrationService({ repoPath: repo.path });

    const front: Agent = { id: "a1", name: "agente-front", role: "front", status: "idle" };
    const back: Agent = { id: "a2", name: "agente-back", role: "back", status: "idle" };
    const wsFront = await workspaces.createWorkspace(front, "main");
    const wsBack = await workspaces.createWorkspace(back, "main");

    await commitIn(wsFront.worktreePath, "shared.txt", "versión del front\n", "feat(front): edita shared.txt");
    await commitIn(wsBack.worktreePath, "shared.txt", "versión del back\n", "feat(back): edita shared.txt");

    const report = await integration.checkCrossAgentConflicts(
      [wsFront.branch, wsBack.branch],
      "main"
    );

    expect(report.ok).toBe(false);
    expect(report.conflictingBranch).toBe(wsBack.branch);
    expect(report.mergedBefore).toEqual([wsFront.branch]);
    expect(report.conflicts).toContain("shared.txt");

    // De nuevo: nada real debe quedar tocado (worktree descartable + abort + cleanup).
    const gMain = simpleGit(repo.path);
    expect((await gMain.status()).isClean()).toBe(true);
  });

  it("mergea los workspaces a 'pre' y luego requiere revisión antes de mergear a 'main'", async () => {
    repo = await createTempRepo();
    const workspaces = new WorkspaceService({ repoPath: repo.path });
    const integration = new IntegrationService({ repoPath: repo.path });

    const front: Agent = { id: "a1", name: "agente-front", role: "front", status: "idle" };
    const back: Agent = { id: "a2", name: "agente-back", role: "back", status: "idle" };
    const wsFront = await workspaces.createWorkspace(front, "main");
    const wsBack = await workspaces.createWorkspace(back, "main");

    await commitIn(wsFront.worktreePath, "front.txt", "hola front\n", "feat(front): archivo propio");
    await commitIn(wsBack.worktreePath, "back.txt", "hola back\n", "feat(back): archivo propio");

    await integration.createIntegrationBranch("pre", "main");

    const r1 = await integration.mergeWorkspaceIntoIntegration(wsFront.branch, "pre");
    expect(r1.success).toBe(true);
    const r2 = await integration.mergeWorkspaceIntoIntegration(wsBack.branch, "pre");
    expect(r2.success).toBe(true);

    // El gate: pedir revisión antes de poder aprobar.
    const gate = await integration.requestReview("pre", "main");
    expect(gate.status).toBe("pending");
    expect(gate.diff).toContain("front.txt");
    expect(gate.diff).toContain("back.txt");

    const merged = await integration.approveAndMerge(gate.id);
    expect(merged.success).toBe(true);

    const gMain = simpleGit(repo.path);
    const status = await gMain.status();
    expect(status.current).toBe("main");

    // main ya tiene los dos archivos de los agentes.
    const files = await gMain.raw(["ls-tree", "-r", "--name-only", "HEAD"]);
    expect(files).toContain("front.txt");
    expect(files).toContain("back.txt");

    expect(integration.getReview(gate.id).status).toBe("approved");
  });

  it("no permite aprobar dos veces la misma review", async () => {
    repo = await createTempRepo();
    const integration = new IntegrationService({ repoPath: repo.path });
    await integration.createIntegrationBranch("pre", "main");

    const gate = await integration.requestReview("pre", "main");
    await integration.approveAndMerge(gate.id);

    await expect(integration.approveAndMerge(gate.id)).rejects.toThrow();
  });
});
