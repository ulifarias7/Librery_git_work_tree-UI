import type {
  Agent,
  AgentStatus,
  ConflictReport,
  IAgentService,
  MergeResult,
  ReviewGate,
  Workspace,
} from "@librery/agent-core";

/** Implementación de IAgentService para el renderer: habla por IPC con AgentOrchestrator (main). */
export class IpcAgentService implements IAgentService {
  constructor(private repoPath: string) {}

  private call<T>(method: string, args: unknown[] = []): Promise<T> {
    return window.agentApi.call<T>(this.repoPath, method, args);
  }

  listAgents(): Promise<Agent[]> {
    return this.call("listAgents");
  }
  registerAgent(input: { id: string; name: string; role: string }): Promise<Agent> {
    return this.call("registerAgent", [input]);
  }
  setAgentStatus(agentId: string, status: AgentStatus): Promise<Agent> {
    return this.call("setAgentStatus", [agentId, status]);
  }
  listWorkspaces(): Promise<Workspace[]> {
    return this.call("listWorkspaces");
  }
  createWorkspace(agentId: string, baseRef: string): Promise<Workspace> {
    return this.call("createWorkspace", [agentId, baseRef]);
  }
  closeWorkspace(workspaceId: string, removeWorktree?: boolean): Promise<void> {
    return this.call("closeWorkspace", [workspaceId, removeWorktree]);
  }
  createIntegrationBranch(name: string, baseRef: string): Promise<void> {
    return this.call("createIntegrationBranch", [name, baseRef]);
  }
  checkCrossAgentConflicts(branches: string[], baseRef: string): Promise<ConflictReport> {
    return this.call("checkCrossAgentConflicts", [branches, baseRef]);
  }
  mergeWorkspaceIntoIntegration(
    workspaceBranch: string,
    integrationBranch: string
  ): Promise<MergeResult> {
    return this.call("mergeWorkspaceIntoIntegration", [workspaceBranch, integrationBranch]);
  }
  requestReview(integrationBranch: string, targetBranch: string): Promise<ReviewGate> {
    return this.call("requestReview", [integrationBranch, targetBranch]);
  }
  approveAndMerge(reviewId: string): Promise<MergeResult> {
    return this.call("approveAndMerge", [reviewId]);
  }
}
