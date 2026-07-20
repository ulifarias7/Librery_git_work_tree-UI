import { GitService } from "../src/GitService.js";

async function main() {
  const s = new GitService(process.cwd());
  const g = await s.getCommitGraph(5);
  console.log("count", g.length);
  console.log(JSON.stringify(g[0], null, 2));
  console.log("all short", g.map((c) => c.shortHash + " " + c.message));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
