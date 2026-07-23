import type { Agent, AgentStatus } from "./types.js";
import { AgentCoreError } from "./types.js";

/**
 * Registro en memoria del estado de los agentes (working/idle/blocked/review).
 * No conoce git: solo lleva el estado que la UI/orquestador necesita mostrar.
 */
export class AgentRegistry {
  private agents = new Map<string, Agent>();

  register(agent: Omit<Agent, "status"> & { status?: AgentStatus }): Agent {
    const full: Agent = { status: "idle", ...agent };
    this.agents.set(full.id, full);
    return full;
  }

  get(agentId: string): Agent {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new AgentCoreError(`Agente no encontrado: ${agentId}`);
    }
    return agent;
  }

  list(): Agent[] {
    return [...this.agents.values()];
  }

  setStatus(agentId: string, status: AgentStatus): Agent {
    const agent = this.get(agentId);
    const updated = { ...agent, status };
    this.agents.set(agentId, updated);
    return updated;
  }

  remove(agentId: string): void {
    this.agents.delete(agentId);
  }
}
