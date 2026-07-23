import { describe, it, expect, afterEach } from "vitest";
import { simpleGit } from "simple-git";
import { WorkspaceService } from "../WorkspaceService.js";
import type { Agent } from "../types.js";
import { createTempRepo, writeFileIn, type TempRepo } from "./testUtils.js";

describe("WorkspaceService", () => {
  let repo: TempRepo;

  afterEach(async () => {
    if (repo) await repo.cleanup();
  });

  it("crea una rama + worktree aislado por agente, con identidad local propia", async () => {
    repo = await createTempRepo();
    const service = new WorkspaceService({ repoPath: repo.path });

    const agentFront: Agent = {
      id: "agent-front-1",
      name: "agente-front",
      role: "front",
      status: "idle",
    };

    const ws = await service.createWorkspace(agentFront, "main");

    expect(ws.branch).toBe("agent/agente-front");
    expect(ws.worktreePath).toContain(".worktrees");

    // El worktree existe y es un repo git real, en su propia rama.
    const wtGit = simpleGit(ws.worktreePath);
    const status = await wtGit.status();
    expect(status.current).toBe("agent/agente-front");

    // La identidad local se configuró en ESE worktree, no globalmente.
    const config = await wtGit.getConfig("user.name");
    expect(config.value).toBe("agente-front");
  });

  it("permite que dos agentes trabajen en paralelo sin pisarse (worktrees separados)", async () => {
    repo = await createTempRepo();
    const service = new WorkspaceService({ repoPath: repo.path });

    const front: Agent = { id: "a1", name: "agente-front", role: "front", status: "idle" };
    const back: Agent = { id: "a2", name: "agente-back", role: "back", status: "idle" };

    const wsFront = await service.createWorkspace(front, "main");
    const wsBack = await service.createWorkspace(back, "main");

    expect(wsFront.worktreePath).not.toBe(wsBack.worktreePath);

    // Cada agente escribe y commitea en SU worktree, en paralelo (simulado con Promise.all).
    await Promise.all([
      (async () => {
        await writeFileIn(wsFront.worktreePath, "front.txt", "trabajo del front\n");
        const g = simpleGit(wsFront.worktreePath);
        await g.add(["front.txt"]);
        await g.commit("feat(front): agrega front.txt");
      })(),
      (async () => {
        await writeFileIn(wsBack.worktreePath, "back.txt", "trabajo del back\n");
        const g = simpleGit(wsBack.worktreePath);
        await g.add(["back.txt"]);
        await g.commit("feat(back): agrega back.txt");
      })(),
    ]);

    const gFront = simpleGit(wsFront.worktreePath);
    const gBack = simpleGit(wsBack.worktreePath);

    const logFront = await gFront.log();
    const logBack = await gBack.log();

    expect(logFront.latest?.message).toContain("front.txt");
    expect(logFront.latest?.author_name).toBe("agente-front");
    expect(logBack.latest?.message).toContain("back.txt");
    expect(logBack.latest?.author_name).toBe("agente-back");

    // main del repo principal no se vio afectada por ninguno de los dos.
    const gMain = simpleGit(repo.path);
    const statusMain = await gMain.status();
    expect(statusMain.current).toBe("main");
    expect(statusMain.isClean()).toBe(true);
  });

  it("reusa la rama/worktree si ya existía (idempotente)", async () => {
    repo = await createTempRepo();
    const service = new WorkspaceService({ repoPath: repo.path });
    const agent: Agent = { id: "a1", name: "agente-front", role: "front", status: "idle" };

    const ws1 = await service.createWorkspace(agent, "main");
    const ws2 = await service.createWorkspace(agent, "main");

    expect(ws1.branch).toBe(ws2.branch);
    expect(ws1.worktreePath).toBe(ws2.worktreePath);
  });

  it("cierra un workspace y elimina su worktree", async () => {
    repo = await createTempRepo();
    const service = new WorkspaceService({ repoPath: repo.path });
    const agent: Agent = { id: "a1", name: "agente-front", role: "front", status: "idle" };

    const ws = await service.createWorkspace(agent, "main");
    await service.closeWorkspace(ws.id, true);

    expect(service.listWorkspaces()).toHaveLength(0);

    const gMain = simpleGit(repo.path);
    const trees = await gMain.raw(["worktree", "list", "--porcelain"]);
    expect(trees).not.toContain(ws.worktreePath);
  });
});
