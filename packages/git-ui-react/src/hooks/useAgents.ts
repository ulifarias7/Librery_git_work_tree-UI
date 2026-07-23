import { useContext } from "react";
import { AgentContext, type AgentContextValue } from "../AgentProvider.js";

export function useAgents(): AgentContextValue {
  const ctx = useContext(AgentContext);
  if (!ctx) throw new Error("useAgents debe usarse dentro de AgentProvider");
  return ctx;
}
