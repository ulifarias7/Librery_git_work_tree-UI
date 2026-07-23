import React, { createContext, useCallback, useMemo, useState } from "react";
import type { IAgentService } from "@librery/agent-core";

export interface AgentContextValue {
  service: IAgentService;
  refreshKey: number;
  refresh: () => void;
}

export const AgentContext = createContext<AgentContextValue | null>(null);

interface AgentProviderProps {
  repoPath: string;
  children: React.ReactNode;
  /** Factory del servicio de agentes. En Electron: IPC hacia AgentOrchestrator (main process). */
  createService: (repoPath: string) => IAgentService;
}

export function AgentProvider({ repoPath, children, createService }: AgentProviderProps) {
  const [refreshKey, setRefreshKey] = useState(0);

  const service = useMemo(() => createService(repoPath), [repoPath, createService]);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  return (
    <AgentContext.Provider value={{ service, refreshKey, refresh }}>
      {children}
    </AgentContext.Provider>
  );
}
