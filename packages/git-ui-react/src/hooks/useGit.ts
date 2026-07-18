import { useContext } from "react";
import { GitContext, type GitContextValue } from "../GitProvider.js";

export function useGit(): GitContextValue {
  const ctx = useContext(GitContext);
  if (!ctx) throw new Error("useGit debe usarse dentro de GitProvider");
  return ctx;
}
