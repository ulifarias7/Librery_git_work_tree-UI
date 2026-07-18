import React, { createContext, useCallback, useMemo, useState } from "react";
import type { IGitService } from "@librery/git-core";

export interface GitContextValue {
  service: IGitService;
  refreshKey: number;
  refresh: () => void;
}

export const GitContext = createContext<GitContextValue | null>(null);

interface GitProviderProps {
  repoPath: string;
  children: React.ReactNode;
  /** Factory del servicio Git. En browser usar un cliente HTTP; en Node: `(p) => new GitService(p)`. */
  createService: (repoPath: string) => IGitService;
}

export function GitProvider({
  repoPath,
  children,
  createService,
}: GitProviderProps) {
  const [refreshKey, setRefreshKey] = useState(0);

  const service = useMemo(
    () => createService(repoPath),
    [repoPath, createService]
  );
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  return (
    <GitContext.Provider value={{ service, refreshKey, refresh }}>
      {children}
    </GitContext.Provider>
  );
}
