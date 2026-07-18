import { GitService } from "../src/GitService.js";

// Ruta REAL — tu monorepo ya tiene .git
const repoPath = "C:/Users/ACER/Desktop/proyectos/Librery_git_work_tree";

async function main() {
  const svc = new GitService(repoPath);

  console.log("Ruta:", repoPath);
  console.log("isRepo:", await svc.isRepo());
  console.log("rama:", await svc.getCurrentBranch());
  console.log("ramas:", await svc.listBranches());
  console.log("archivos:", await svc.getWorkingTree());
  console.log("commits:", await svc.getCommitGraph(5));
}

main();

// este archivo es la prueba tipo smoke-test-ts dsi la libreria simple git esta funcionando correctamente.
// para correrlo, ejecuta desde la raiz
//pnpm --filter @librery/git-core check-repo 

