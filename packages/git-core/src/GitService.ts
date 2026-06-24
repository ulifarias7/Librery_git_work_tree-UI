// clase principal que implementa la logica de git
import { simpleGit, SimpleGit } from "simple-git";
import type { Branch, CommitNode, MergeResult, TrackedFile } from "./types.js";

export class GitService {
  private git: SimpleGit;

  constructor(private repoPath: string) {
    this.git = simpleGit(repoPath);
  }

  async isRepo(): Promise<boolean> {
    return this.git.checkIsRepo();
  }

  async getCurrentBranch(): Promise<string> {
    throw new Error("Not implemented");
  }

  async listBranches(): Promise<Branch[]> {
    throw new Error("Not implemented");
  }

  async getWorkingTree(): Promise<TrackedFile[]> {
    throw new Error("Not implemented");
  }

  async getCommitGraph(limit = 100): Promise<CommitNode[]> {
    throw new Error("Not implemented");
  }

  async stage(files: string[]): Promise<void> {
    throw new Error("Not implemented");
  }

  async unstage(files: string[]): Promise<void> {
    throw new Error("Not implemented");
  }

  async commit(message: string): Promise<void> {
    throw new Error("Not implemented");
  }

  async createBranch(name: string, fromRef: string): Promise<void> {
    throw new Error("Not implemented");
  }

  async checkout(ref: string): Promise<void> {
    throw new Error("Not implemented");
  }

  async merge(sourceBranch: string): Promise<MergeResult> {
    throw new Error("Not implemented");
  }
}