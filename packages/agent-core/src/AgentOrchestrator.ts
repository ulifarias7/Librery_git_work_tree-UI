import type {
  Agent,
  AgentStatus,
  ConflictReport,
  GitServiceFactory,
  MergeResult,
  ReviewGate,
  Workspace,
} from "./types.js";
import { AgentRegistry } from "./AgentRegistry.js";
import { WorkspaceService } from "./WorkspaceService.js";
import { IntegrationService } from "./IntegrationService.js";

/**
 * Contrato público de orquestación de agentes para UN repo. Pensado para
 * exponerse tal cual por IPC (Electron) o HTTP (web), igual que `IGitService`
 * en @librery/git-core.
 */
export interface IAgentService {
  listAgents(): Promise<Agent[]>;
  registerAgent(input: { id: string; name: string; role: string }): Promise<Agent>;
  setAgentStatus(agentId: string, status: AgentStatus): Promise<Agent>;
  listWorkspaces(): Promise<Workspace[]>;
  createWorkspace(agentId: string, baseRef: string): Promise<Workspace>;
  closeWorkspace(workspaceId: string, removeWorktree?: boolean): Promise<void>;
  createIntegrationBranch(name: string, baseRef: string): Promise<void>;
  checkCrossAgentConflicts(branches: string[], baseRef: string): Promise<ConflictReport>;
  mergeWorkspaceIntoIntegration(
    workspaceBranch: string,
    integrationBranch: string
  ): Promise<MergeResult>;
  requestReview(integrationBranch: string, targetBranch: string): Promise<ReviewGate>;
  approveAndMerge(reviewId: string): Promise<MergeResult>;
}

export interface AgentOrchestratorOptions {
  repoPath: string;
  worktreesRoot?: string;
  gitServiceFactory?: GitServiceFactory;
}

/**
 * Fachada única: junta AgentRegistry + WorkspaceService + IntegrationService
 * detrás de una sola API. Es lo que instancia (una vez por repo) apps/desktop
 * y expone por IPC.
 */
export class AgentOrchestrator implements IAgentService {
  private registry = new AgentRegistry();
  private workspaces: WorkspaceService;
  private integration: IntegrationService;

  constructor(options: AgentOrchestratorOptions) {
    this.workspaces = new WorkspaceService(options);
    this.integration = new IntegrationService(options);
  }

  async listAgents(): Promise<Agent[]> {
    return this.registry.list();
  }

  async registerAgent(input: { id: string; name: string; role: string }): Promise<Agent> {
    return this.registry.register({ ...input, status: "idle" });
  }

  async setAgentStatus(agentId: string, status: AgentStatus): Promise<Agent> {
    return this.registry.setStatus(agentId, status);
  }

  async listWorkspaces(): Promise<Workspace[]> {
    return this.workspaces.listWorkspaces();
  }

  /** Fork de rama + worktree aislado, y pasa el agente a "working". */
  async createWorkspace(agentId: string, baseRef: string): Promise<Workspace> {
    const agent = this.registry.get(agentId);
    const ws = await this.workspaces.createWorkspace(agent, baseRef);
    this.registry.setStatus(agentId, "working");
    return ws;
  }

  async closeWorkspace(workspaceId: string, removeWorktree = true): Promise<void> {
    const ws = this.workspaces.getWorkspace(workspaceId);
    await this.workspaces.closeWorkspace(workspaceId, removeWorktree);
    try {
      this.registry.setStatus(ws.agentId, "idle");
    } catch {
      // El agente ya no está registrado: no bloqueante.
    }
  }

  async createIntegrationBranch(name: string, baseRef: string): Promise<void> {
    return this.integration.createIntegrationBranch(name, baseRef);
  }

  async checkCrossAgentConflicts(
    branches: string[],
    baseRef: string
  ): Promise<ConflictReport> {
    return this.integration.checkCrossAgentConflicts(branches, baseRef);
  }

  /** Al mergear exitosamente, pasa al agente dueño de esa rama a "review". */
  async mergeWorkspaceIntoIntegration(
    workspaceBranch: string,
    integrationBranch: string
  ): Promise<MergeResult> {
    const result = await this.integration.mergeWorkspaceIntoIntegration(
      workspaceBranch,
      integrationBranch
    );
    if (result.success) {
      const ws = this.workspaces.listWorkspaces().find((w) => w.branch === workspaceBranch);
      if (ws) {
        try {
          this.registry.setStatus(ws.agentId, "review");
        } catch {
          // no bloqueante
        }
      }
    }
    return result;
  }

  async requestReview(integrationBranch: string, targetBranch: string): Promise<ReviewGate> {
    return this.integration.requestReview(integrationBranch, targetBranch);
  }

  async approveAndMerge(reviewId: string): Promise<MergeResult> {
    return this.integration.approveAndMerge(reviewId);
  }
}
