// clase principal que implementa la logica de git
import { simpleGit, SimpleGit } from "simple-git";
import { resolve, normalize } from "node:path";
import type {
  Branch,
  CommitNode,
  MergeResult,
  TrackedFile,
  IGitService,
  Worktree,
} from "./types.js";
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

function validateWorktreePath(worktreePath: string): void {
  if (worktreePath.includes("..")) {
    throw new GitError(`Ruta de worktree inválida: ${worktreePath}`);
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

function normalizePath(p: string): string {
  return normalize(resolve(p)).replace(/\\/g, "/").toLowerCase();
}

/** Parsea "[ahead 3, behind 1]" / "[ahead 2]" / "[gone]" / "" del upstream:track. */
function parseTrack(track: string): { ahead?: number; behind?: number } {
  const aheadMatch = track.match(/ahead (\d+)/);
  const behindMatch = track.match(/behind (\d+)/);
  return {
    ahead: aheadMatch ? Number(aheadMatch[1]) : undefined,
    behind: behindMatch ? Number(behindMatch[1]) : undefined,
  };
}

export class GitService implements IGitService {
  private git: SimpleGit;

  constructor(private repoPath: string) {
    this.git = simpleGit(repoPath);
  }

  async isRepo(): Promise<boolean> {
    return this.git.checkIsRepo();
  }

  async getCurrentBranch(): Promise<string> {
    const summary = await this.git.branch();
    return summary.current;
  }

  async listBranches(): Promise<Branch[]> {
    const format =
      "%(refname:short)%00%(objectname:short)%00%(HEAD)%00%(upstream:short)%00%(upstream:track)";

    const parse = (raw: string, isRemote: boolean): Branch[] =>
      raw
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [name, commit, headMarker, upstream, track] = line.split("\0");
          const { ahead, behind } = parseTrack(track ?? "");
          return {
            name,
            commit,
            current: headMarker === "*",
            isRemote,
            upstream: upstream || undefined,
            ahead,
            behind,
          };
        });

    const [localRaw, remoteRaw] = await Promise.all([
      this.git.raw(["for-each-ref", `--format=${format}`, "refs/heads"]),
      this.git.raw(["for-each-ref", `--format=${format}`, "refs/remotes"]),
    ]);

    const local = parse(localRaw, false);
    const remote = parse(remoteRaw, true).filter(
      (b) => !b.name.endsWith("/HEAD")
    );

    return [...local, ...remote];
  }

  async getWorkingTree(): Promise<TrackedFile[]> {
    const status = await this.git.status();
    const files: TrackedFile[] = [];
    const conflicted = new Set(status.conflicted);

    // Usar status.files (index + working_dir): simple-git mete en
    // `modified` también archivos ya staged (index=M, working_dir=espacio).
    for (const entry of status.files) {
      const { path, index, working_dir: work } = entry;

      if (
        conflicted.has(path) ||
        index === "U" ||
        work === "U" ||
        index === "A" && work === "A"
      ) {
        files.push({ path, status: "conflicted" });
        continue;
      }

      // Sin seguimiento: ??
      if (index === "?" || work === "?") {
        files.push({ path, status: "untracked" });
        continue;
      }

      // Cambios en el índice → En stage
      if (index !== " " && index !== "?") {
        files.push({ path, status: "staged" });
      }

      // Cambios en el working tree (aún no staged o parciales)
      if (work === "M" || work === "T") {
        files.push({ path, status: "modified" });
      } else if (work === "A") {
        files.push({ path, status: "added" });
      } else if (work === "D") {
        files.push({ path, status: "deleted" });
      } else if (work === "R" || work === "C") {
        files.push({ path, status: "renamed" });
      }
    }

    return files;
  }

  async getCommitGraph(limit = 100, ref?: string): Promise<CommitNode[]> {
    const args = [
      "log",
      `--max-count=${String(limit)}`,
      ...(ref ? [ref] : ["--all"]),
      "--pretty=format:%H%x00%h%x00%s%x00%an%x00%aI%x00%P%x00%d",
    ];
    const raw = await this.git.raw(args);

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

  async getDiff(path: string): Promise<string> {
    validateFilePath(path);
    const staged = await this.git.diff(["--cached", "--", path]);
    const unstaged = await this.git.diff(["--", path]);
    const parts = [staged, unstaged].filter((p) => p.trim());
    if (parts.length === 0) {
      // untracked: show as new file content via show / or empty
      try {
        const status = await this.git.status();
        if (status.not_added.includes(path) || status.created.includes(path)) {
          return `(archivo nuevo / sin diff staged)\n${path}`;
        }
      } catch {
        /* ignore */
      }
      return "(sin diferencias)";
    }
    return parts.join("\n\n");
  }

  async getBranchDiff(base: string, compare: string): Promise<string> {
    validateBranchName(base);
    validateBranchName(compare);
    const diff = await this.git.diff([`${base}...${compare}`]);
    return diff.trim() ? diff : "(sin diferencias)";
  }

  async setLocalIdentity(name: string, email: string): Promise<void> {
    // Config por-worktree (no compartida): necesita habilitar la extensión una vez.
    // Sin esto, `git config user.name` escribiría al config compartido del repo y
    // "pisaría" la identidad de otros worktrees/agentes.
    await this.git.raw(["config", "extensions.worktreeConfig", "true"]);
    await this.git.raw(["config", "--worktree", "user.name", name]);
    await this.git.raw(["config", "--worktree", "user.email", email]);
  }

  async getConflicts(): Promise<string[]> {
    const status = await this.git.status();
    return status.conflicted;
  }

  async abortMerge(): Promise<void> {
    await this.git.raw(["merge", "--abort"]);
  }

  async fetch(): Promise<void> {
    await this.git.fetch();
  }

  async pull(): Promise<void> {
    await this.git.pull();
  }

  async push(): Promise<void> {
    await this.git.push();
  }

  async listWorktrees(): Promise<Worktree[]> {
    const raw = await this.git.raw(["worktree", "list", "--porcelain"]);
    const blocks = raw.trim().split("\n\n").filter(Boolean);
    const mainNorm = normalizePath(this.repoPath);

    return blocks.map((block) => {
      const lines = block.split("\n");
      let path = "";
      let commit = "";
      let branch = "detached";

      for (const line of lines) {
        if (line.startsWith("worktree ")) path = line.slice("worktree ".length);
        else if (line.startsWith("HEAD ")) commit = line.slice("HEAD ".length).slice(0, 7);
        else if (line.startsWith("branch ")) {
          branch = line.slice("branch ".length).replace(/^refs\/heads\//, "");
        } else if (line === "detached") {
          branch = "detached";
        }
      }

      return {
        path,
        branch,
        commit,
        isMain: normalizePath(path) === mainNorm,
      };
    });
  }

  async addWorktree(
    worktreePath: string,
    branch: string,
    options?: { createBranch?: boolean; baseRef?: string; detach?: boolean }
  ): Promise<void> {
    validateWorktreePath(worktreePath);
    validateBranchName(branch);

    const args = ["worktree", "add"];
    if (options?.detach) args.push("--detach");
    if (options?.createBranch) {
      args.push("-b", branch, worktreePath);
      if (options.baseRef) args.push(options.baseRef);
    } else {
      args.push(worktreePath, branch);
    }

    await this.git.raw(args);
  }

  async removeWorktree(worktreePath: string, force = false): Promise<void> {
    validateWorktreePath(worktreePath);
    if (normalizePath(worktreePath) === normalizePath(this.repoPath)) {
      throw new GitError("No se puede eliminar el worktree principal");
    }
    const args = ["worktree", "remove", worktreePath];
    if (force) args.push("--force");
    await this.git.raw(args);
  }
}
