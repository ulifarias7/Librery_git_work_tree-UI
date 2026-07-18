import type {
  Branch,
  CommitNode,
  IGitService,
  MergeResult,
  TrackedFile,
} from "@librery/git-core";

/**
 * Cliente HTTP que implementa IGitService.
 * El browser no puede usar simple-git; llama a la API del servidor Vite.
 */
export class ApiGitService implements IGitService {
  constructor(private repoPath: string) {}

  private async call<T>(method: string, args: unknown[] = []): Promise<T> {
    const res = await fetch("/api/git", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        repoPath: this.repoPath,
        method,
        args,
      }),
    });

    const data = (await res.json()) as { result?: T; error?: string };
    if (!res.ok || data.error) {
      throw new Error(data.error ?? `Error HTTP ${res.status}`);
    }
    return data.result as T;
  }

  isRepo(): Promise<boolean> {
    return this.call("isRepo");
  }

  getCurrentBranch(): Promise<string> {
    return this.call("getCurrentBranch");
  }

  listBranches(): Promise<Branch[]> {
    return this.call("listBranches");
  }

  getWorkingTree(): Promise<TrackedFile[]> {
    return this.call("getWorkingTree");
  }

  getCommitGraph(limit = 100): Promise<CommitNode[]> {
    return this.call("getCommitGraph", [limit]);
  }

  stage(files: string[]): Promise<void> {
    return this.call("stage", [files]);
  }

  unstage(files: string[]): Promise<void> {
    return this.call("unstage", [files]);
  }

  commit(message: string): Promise<void> {
    return this.call("commit", [message]);
  }

  createBranch(name: string, fromRef: string): Promise<void> {
    return this.call("createBranch", [name, fromRef]);
  }

  checkout(ref: string): Promise<void> {
    return this.call("checkout", [ref]);
  }

  merge(sourceBranch: string): Promise<MergeResult> {
    return this.call("merge", [sourceBranch]);
  }
}
