// en este archivo van los tipos de datos compartidos entre los diferentes paquetes de git-core

export interface CommitNode {
  hash: string;
  shortHash: string;
  message: string;
  author: string;
  date: Date;
  parents: string[];
  refs: string[]; // ej: ["main", "origin/main"]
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
  | "renamed";

export interface TrackedFile {
  path: string;
  status: FileStatus;
}

export interface MergeResult {
  success: boolean;
  conflicts?: string[];
  message: string;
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
  getCommitGraph(limit?: number): Promise<CommitNode[]>;
  stage(files: string[]): Promise<void>;
  unstage(files: string[]): Promise<void>;
  commit(message: string): Promise<void>;
  createBranch(name: string, fromRef: string): Promise<void>;
  checkout(ref: string): Promise<void>;
  merge(sourceBranch: string): Promise<MergeResult>;
}
