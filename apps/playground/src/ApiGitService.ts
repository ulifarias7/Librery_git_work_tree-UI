import type {
  Branch,
  CommitNode,
  IGitService,
  MergeResult,
  TrackedFile,
  Worktree,
} from "@librery/git-core";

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
  getCommitGraph(limit = 100, ref?: string): Promise<CommitNode[]> {
    return this.call("getCommitGraph", ref ? [limit, ref] : [limit]);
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
  getDiff(path: string): Promise<string> {
    return this.call("getDiff", [path]);
  }
  getBranchDiff(base: string, compare: string): Promise<string> {
    return this.call("getBranchDiff", [base, compare]);
  }
  setLocalIdentity(name: string, email: string): Promise<void> {
    return this.call("setLocalIdentity", [name, email]);
  }
  getConflicts(): Promise<string[]> {
    return this.call("getConflicts");
  }
  abortMerge(): Promise<void> {
    return this.call("abortMerge");
  }
  fetch(): Promise<void> {
    return this.call("fetch");
  }
  pull(): Promise<void> {
    return this.call("pull");
  }
  push(): Promise<void> {
    return this.call("push");
  }
  listWorktrees(): Promise<Worktree[]> {
    return this.call("listWorktrees");
  }
  addWorktree(
    worktreePath: string,
    branch: string,
    options?: { createBranch?: boolean; baseRef?: string; detach?: boolean }
  ): Promise<void> {
    return this.call("addWorktree", [worktreePath, branch, options]);
  }
  removeWorktree(worktreePath: string, force?: boolean): Promise<void> {
    return this.call("removeWorktree", [worktreePath, force]);
  }
}
