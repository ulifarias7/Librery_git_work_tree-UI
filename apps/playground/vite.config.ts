import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { GitService } from "@librery/git-core";

type GitMethod =
  | "isRepo"
  | "getCurrentBranch"
  | "listBranches"
  | "getWorkingTree"
  | "getCommitGraph"
  | "stage"
  | "unstage"
  | "commit"
  | "createBranch"
  | "checkout"
  | "merge"
  | "getDiff"
  | "getBranchDiff"
  | "setLocalIdentity"
  | "getConflicts"
  | "abortMerge"
  | "fetch"
  | "pull"
  | "push"
  | "listWorktrees"
  | "addWorktree"
  | "removeWorktree";

function readBody(req: import("http").IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(Buffer.from(c)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function gitApiPlugin(): Plugin {
  return {
    name: "git-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/git") || req.method !== "POST") {
          next();
          return;
        }

        try {
          const raw = await readBody(req);
          const body = JSON.parse(raw || "{}") as {
            repoPath?: string;
            method?: GitMethod;
            args?: unknown[];
          };

          const { repoPath, method, args = [] } = body;
          if (!repoPath || !method) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({ error: "Faltan repoPath o method en el body" })
            );
            return;
          }

          const service = new GitService(repoPath);
          const fn = service[method];
          if (typeof fn !== "function") {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: `Método desconocido: ${method}` }));
            return;
          }

          const result = await (fn as (...a: unknown[]) => Promise<unknown>).apply(
            service,
            args
          );

          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ result }));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : String(err),
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), gitApiPlugin()],
  server: {
    port: 5173,
  },
});
