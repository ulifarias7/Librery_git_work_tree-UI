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