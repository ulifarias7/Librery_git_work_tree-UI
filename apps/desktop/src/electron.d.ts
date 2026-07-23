export interface GitApi {
  call<T = unknown>(repoPath: string, method: string, args?: unknown[]): Promise<T>;
}

export interface AgentApi {
  call<T = unknown>(repoPath: string, method: string, args?: unknown[]): Promise<T>;
}

export interface SystemApi {
  pickDirectory(): Promise<string | null>;
}

declare global {
  interface Window {
    gitApi: GitApi;
    agentApi: AgentApi;
    systemApi: SystemApi;
  }
}
