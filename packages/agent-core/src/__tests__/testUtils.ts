// Utilidades SOLO para tests: crea repos git reales y descartables en el directorio temporal.
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { simpleGit } from "simple-git";

export interface TempRepo {
  path: string;
  cleanup: () => Promise<void>;
}

/** Crea un repo git real con un commit inicial en "main", listo para testear worktrees/merges. */
export async function createTempRepo(): Promise<TempRepo> {
  const path = await mkdtemp(join(tmpdir(), "librery-agent-core-"));
  const git = simpleGit(path);
  await git.init(["--initial-branch=main"]);
  await git.addConfig("user.name", "Test User");
  await git.addConfig("user.email", "test@local");
  await writeFile(join(path, "README.md"), "# repo de prueba\n");
  await git.add(["README.md"]);
  await git.commit("chore: commit inicial");

  return {
    path,
    cleanup: async () => {
      await rm(path, { recursive: true, force: true });
    },
  };
}

export async function writeFileIn(repoPath: string, relPath: string, contents: string): Promise<void> {
  const full = join(repoPath, relPath);
  await mkdir(join(full, ".."), { recursive: true });
  await writeFile(full, contents);
}

export function uniqueName(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}
