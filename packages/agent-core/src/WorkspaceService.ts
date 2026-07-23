import { join, relative, sep, dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { GitService } from "@librery/git-core";
import type { IGitService } from "@librery/git-core";
import type { Agent, GitServiceFactory, Workspace } from "./types.js";
import { AgentCoreError } from "./types.js";

function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface WorkspaceServiceOptions {
  /** Repo principal (donde viven las ramas). */
  repoPath: string;
  /** Carpeta donde se crean los worktrees de los agentes. Default: `<repoPath>/.worktrees`. */
  worktreesRoot?: string;
  /** Permite inyectar un GitService de test en vez del real (basado en simple-git). */
  gitServiceFactory?: GitServiceFactory;
}

/**
 * Crea y gestiona Workspaces: fork de rama + git worktree aislado + agente asignado.
 * Este es EL requisito técnico clave: cada agente trabaja en su propio working
 * directory (worktree) para poder correr en paralelo sin pisarse.
 */
export class WorkspaceService {
  private readonly repoPath: string;
  private readonly worktreesRoot: string;
  private readonly gitServiceFactory: GitServiceFactory;
  private readonly repoGit: IGitService;
  private workspaces = new Map<string, Workspace>();

  constructor(options: WorkspaceServiceOptions) {
    this.repoPath = options.repoPath;
    this.worktreesRoot = options.worktreesRoot ?? join(options.repoPath, ".worktrees");
    this.gitServiceFactory = options.gitServiceFactory ?? ((p: string) => new GitService(p));
    this.repoGit = this.gitServiceFactory(this.repoPath);
  }

  /**
   * Si `worktreesRoot` cae dentro del repo (default), asegura que git lo ignore
   * localmente (`.git/info/exclude`) para que `main` no lo vea como untracked.
   * No modifica archivos versionados: no requiere commit.
   */
  private async ensureWorktreesIgnored(): Promise<void> {
    const rel = relative(this.repoPath, this.worktreesRoot);
    if (rel.startsWith("..") || rel === "") return; // queda fuera del repo, no hace falta
    const pattern = `/${rel.split(sep).join("/")}/`;
    const excludePath = join(this.repoPath, ".git", "info", "exclude");
    try {
      const current = await readFile(excludePath, "utf8").catch(() => "");
      if (current.includes(pattern)) return;
      await mkdir(dirname(excludePath), { recursive: true });
      await appendFile(excludePath, `${current.endsWith("\n") || !current ? "" : "\n"}${pattern}\n`);
    } catch {
      // No crítico: si falla, seguimos igual (el worktree se crea de todas formas).
    }
  }

  /** Crea (o reutiliza) la rama del agente y le da un worktree propio, con identidad git local. */
  async createWorkspace(agent: Agent, baseRef: string): Promise<Workspace> {
    await this.ensureWorktreesIgnored();
    const branch = `agent/${slugify(agent.name)}`;
    const worktreePath = join(this.worktreesRoot, slugify(agent.name));

    const existing = await this.repoGit.listBranches();
    const branchExists = existing.some((b) => !b.isRemote && b.name === branch);

    if (branchExists) {
      // Rama ya creada (ej. sesión anterior): reusar, solo agregar worktree si falta.
      const trees = await this.repoGit.listWorktrees();
      const already = trees.some((w) => w.branch === branch);
      if (!already) {
        await this.repoGit.addWorktree(worktreePath, branch);
      }
    } else {
      await this.repoGit.addWorktree(worktreePath, branch, {
        createBranch: true,
        baseRef,
      });
    }

    const worktreeGit = this.gitServiceFactory(worktreePath);
    await worktreeGit.setLocalIdentity(agent.name, `${agent.id}@agents.local`);

    const workspace: Workspace = {
      id: randomUUID(),
      agentId: agent.id,
      branch,
      worktreePath,
      baseRef,
      createdAt: new Date().toISOString(),
    };
    this.workspaces.set(workspace.id, workspace);
    return workspace;
  }

  listWorkspaces(): Workspace[] {
    return [...this.workspaces.values()];
  }

  getWorkspace(workspaceId: string): Workspace {
    const ws = this.workspaces.get(workspaceId);
    if (!ws) throw new AgentCoreError(`Workspace no encontrado: ${workspaceId}`);
    return ws;
  }

  /** Devuelve un GitService apuntando al worktree del workspace (para stage/commit del agente). */
  gitFor(workspaceId: string): IGitService {
    const ws = this.getWorkspace(workspaceId);
    return this.gitServiceFactory(ws.worktreePath);
  }

  async closeWorkspace(workspaceId: string, removeWorktree = true): Promise<void> {
    const ws = this.getWorkspace(workspaceId);
    if (removeWorktree) {
      await this.repoGit.removeWorktree(ws.worktreePath, true);
    }
    this.workspaces.delete(workspaceId);
  }
}
