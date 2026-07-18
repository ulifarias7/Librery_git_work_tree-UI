// clase principal que implementa la logica de git
import { simpleGit, SimpleGit } from "simple-git";
import type { Branch, CommitNode, MergeResult, TrackedFile, IGitService } from "./types.js";
import { GitError } from "./types.js";

const BRANCH_NAME_REGEX = /^[a-zA-Z0-9._/-]+$/;

function validateBranchName(name: string): void {
  if (!BRANCH_NAME_REGEX.test(name)) {
    throw new GitError(`Nombre de rama inválido: ${name}`);
  }
}
function validateFilePath(file: string): void {
  if (file.includes("..")) {
    throw new GitError(`Ruta de archivo inválida: ${file}`);
  }
}

function parseRefs(refs: string): string[] {
  if (!refs) return [];
  return refs
    .replace(/^\s*\(/, "")
    .replace(/\)\s*$/, "")
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.replace(/^HEAD\s*->\s*/, "").replace(/^tag:\s*/, ""))
    .filter((r) => r && r !== "HEAD");
}

export class GitService implements IGitService {
  private git: SimpleGit;

  constructor(private repoPath: string) {
    this.git = simpleGit(repoPath);
  }

  async isRepo(): Promise<boolean> {
    return this.git.checkIsRepo();
  }

  // devuelve "main" (o la rama activa).
  async getCurrentBranch(): Promise<string> {
    const summary = await this.git.branch();
    return summary.current;
  }

  // devuelve todas las ramas locales (no remotes) con estado actual y commit.
  async listBranches(): Promise<Branch[]> {
    const summary = await this.git.branch();
    const current = summary.current;
    return summary.all
      .filter((name) => !name.startsWith("remotes/"))
      .map((name) => ({
        name,
        current: name === current,
        commit: summary.branches[name]?.commit ?? "",
      }));
  }

  async getWorkingTree(): Promise<TrackedFile[]> {
    const status = await this.git.status();
    const files: TrackedFile[] = [];

    for (const file of status.modified) {
        files.push({ path: file, status: "modified" });
    }
    for (const file of status.created) {
        files.push({ path: file, status: "added" });
    }
    for (const file of status.deleted) {
        files.push({ path: file, status: "deleted" });
    }
    for (const file of status.not_added) {
        files.push({ path: file, status: "untracked" });
    }
    for (const file of status.staged) {
        files.push({ path: file, status: "staged" });
    }

    return files;
  }

  async getCommitGraph(limit = 100): Promise<CommitNode[]> {
    const raw = await this.git.raw([
      "log",
      `--max-count=${String(limit)}`,
      "--all",
      "--pretty=format:%H%x00%h%x00%s%x00%an%x00%aI%x00%P%x00%d",
    ]);

    if (!raw.trim()) return [];

    return raw
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [hash, shortHash, message, author, date, parents, refs] =
          line.split("\0");
        return {
          hash,
          shortHash,
          message,
          author,
          date: new Date(date),
          parents: parents ? parents.split(" ").filter(Boolean) : [],
          refs: parseRefs(refs ?? ""),
        };
      });
  }
//comentario 2
//comentario de que hace esta funcion
  async stage(files: string[]): Promise<void> {
    files.forEach(validateFilePath);
    await this.git.add(files);
  }

  async unstage(files: string[]): Promise<void> {
    files.forEach(validateFilePath);
    await this.git.reset(["HEAD", ...files]);
  }

  async commit(message: string): Promise<void> {
    if (!message.trim()) {
      throw new GitError("El mensaje de commit no puede estar vacío");
    }
    await this.git.commit(message);
  }

  async createBranch(name: string, fromRef: string): Promise<void> {
    validateBranchName(name);
    await this.git.branch([name, fromRef]);
  }

  async checkout(ref: string): Promise<void> {
    await this.git.checkout(ref);
  }

  async merge(sourceBranch: string): Promise<MergeResult> {
    try {
      await this.git.merge([sourceBranch]);
      return { success: true, message: `Merge de ${sourceBranch} completado` };
    } catch (err) {
      const status = await this.git.status();
      if (status.conflicted.length > 0) {
        return {
          success: false,
          conflicts: status.conflicted,
          message: "Merge con conflictos",
        };
      }
      throw new GitError(String(err));
    }
  }
}