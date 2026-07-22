// Tipos compartidos de @librery/git-core

export interface CommitNode {
  hash: string;
  shortHash: string;
  message: string;
  author: string;
  date: Date;
  parents: string[];
  refs: string[];
}

export interface Branch {
  name: string;
  current: boolean;
  commit: string;
}

export type FileStatus =
  | "modified"
  | "added"
  | "deleted"
  | "untracked"
  | "staged"
  | "renamed"
  | "conflicted";

export interface TrackedFile {
  path: string;
  status: FileStatus;
}

export interface MergeResult {
  success: boolean;
  conflicts?: string[];
  message: string;
}

export interface Worktree {
  path: string;
  branch: string;
  commit: string;
  isMain: boolean;
}

export class GitError extends Error {
  constructor(
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = "GitError";
  }
}

/** Contrato público de GitService (útil para adaptadores HTTP en el browser). */
export interface IGitService {
  isRepo(): Promise<boolean>;
  getCurrentBranch(): Promise<string>;
  listBranches(): Promise<Branch[]>;
  getWorkingTree(): Promise<TrackedFile[]>;
  getCommitGraph(limit?: number, ref?: string): Promise<CommitNode[]>;
  stage(files: string[]): Promise<void>;
  unstage(files: string[]): Promise<void>;
  commit(message: string): Promise<void>;
  createBranch(name: string, fromRef: string): Promise<void>;
  checkout(ref: string): Promise<void>;
  merge(sourceBranch: string): Promise<MergeResult>;
  getDiff(path: string): Promise<string>;
  getConflicts(): Promise<string[]>;
  abortMerge(): Promise<void>;
  fetch(): Promise<void>;
  pull(): Promise<void>;
  push(): Promise<void>;
  listWorktrees(): Promise<Worktree[]>;
  addWorktree(
    worktreePath: string,
    branch: string,
    options?: { createBranch?: boolean; baseRef?: string }
  ): Promise<void>;
  removeWorktree(worktreePath: string, force?: boolean): Promise<void>;
}
