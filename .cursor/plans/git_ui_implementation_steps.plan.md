---
name: Git UI — Pasos de implementación
overview: "Plan incremental paso a paso para construir la librería de interfaz Git. Cada paso es independiente y verificable. Implementar en orden; no avanzar hasta que el paso actual funcione."
todos:
  - id: paso-0-prerequisitos
    content: "Paso 0: Verificar Node 20+, pnpm/npm, Git for Windows y repo de prueba local"
    status: pending
  - id: paso-1-monorepo
    content: "Paso 1: Scaffold monorepo (pnpm workspaces, tsconfig, packages vacíos, build OK)"
    status: pending
  - id: paso-2-git-core-base
    content: "Paso 2: Package git-core — tipos, GitService esqueleto, instalar simple-git"
    status: pending
  - id: paso-3-gitservice-lectura
    content: "Paso 3: GitService solo lectura — isRepo, listBranches, getWorkingTree, getCommitGraph"
    status: pending
  - id: paso-4-gitservice-escritura
    content: "Paso 4: GitService escritura — stage, unstage, commit, createBranch, checkout, merge"
    status: pending
  - id: paso-5-git-ui-base
    content: "Paso 5: Package git-ui-react — GitProvider, useGit hook, peer deps React"
    status: pending
  - id: paso-6-file-tracker
    content: "Paso 6: Componente FileTracker — listas de archivos, stage/unstage, commit"
    status: pending
  - id: paso-7-branch-graph
    content: "Paso 7: BranchGraph + ContextMenu — grafo, crear rama, checkout, merge"
    status: pending
  - id: paso-8-playground
    content: "Paso 8: App playground con Vite — demo mouse-only contra repo real"
    status: pending
  - id: paso-9-fase-2
    content: "Paso 9 (fase 2): conflictos de merge, diff, fetch/pull/push, paginación del grafo"
    status: pending
isProject: true
---

# Git UI Library — Plan de implementación incremental

Plan detallado para ir implementando de a una cosa. Basado en [git_ui_library_2b78d6eb.plan.md](./git_ui_library_2b78d6eb.plan.md).

**Regla:** no avances al siguiente paso hasta verificar que el actual funciona.

---

## Aclaración: dependencias npm vs fork

`simple-git` y `@gitgraph/react` son **paquetes npm**. Los instalas con `pnpm add`; **no hace falta fork**. Solo harías fork si quisieras modificar el código fuente de esas librerías.

---

## Mapa general

```mermaid
flowchart TD
  S0[Paso0_Prerequisitos]
  S1[Paso1_Monorepo]
  S2[Paso2_git-core_base]
  S3[Paso3_GitService_lectura]
  S4[Paso4_GitService_escritura]
  S5[Paso5_git-ui-react_base]
  S6[Paso6_FileTracker]
  S7[Paso7_BranchGraph]
  S8[Paso8_Playground]
  S9[Paso9_Merge_y_conflictos]

  S0 --> S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9
```

---

## Paso 0 — Prerequisitos

**Objetivo:** Entorno listo antes de escribir código.

| Herramienta | Para qué | Verificar |
|---|---|---|
| Node.js 20+ | Runtime | `node -v` |
| pnpm (recomendado) o npm | Monorepo + dependencias | `pnpm -v` |
| Git for Windows | Motor real detrás de simple-git | `git --version` |
| Repo de prueba | Probar operaciones | Carpeta con `git init` y varios commits |

**Repo de prueba sugerido:**

```bash
mkdir test-repo && cd test-repo
git init
echo "hello" > file.txt
git add . && git commit -m "initial"
echo "change" >> file.txt
git checkout -b feature/test
git commit -am "feature commit"
git checkout main
```

**Entregable:** comandos anteriores funcionan sin error.

---

## Paso 1 — Estructura del monorepo

**Objetivo:** Workspace vacío pero compilable.

### Estructura de carpetas

```
Librery_git_work_tree/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── .gitignore
├── packages/
│   └── git-core/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           └── index.ts
├── packages/
│   └── git-ui-react/          # vacío hasta Paso 5
└── apps/
    └── playground/              # vacío hasta Paso 8
```

### Archivo raíz `package.json`

```json
{
  "name": "librery-git-work-tree",
  "private": true,
  "scripts": {
    "build": "pnpm -r run build",
    "dev": "pnpm --filter playground dev",
    "test": "pnpm -r run test"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "@types/node": "^20.0.0"
  }
}
```

### Archivo `pnpm-workspace.yaml`

```yaml
packages:
  - "packages/*"
  - "apps/*"
```

### Archivo `tsconfig.base.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  }
}
```

### Archivo `.gitignore`

```
node_modules/
dist/
*.log
.env
.DS_Store
```

### Package `packages/git-core/package.json`

```json
{
  "name": "@librery/git-core",
  "version": "0.1.0",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "types": "./dist/index.d.ts"
    }
  },
  "scripts": {
    "build": "tsc",
    "test": "vitest run"
  }
}
```

### Package `packages/git-core/tsconfig.json`

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"]
}
```

### Package `packages/git-core/src/index.ts` (placeholder)

```typescript
export const GIT_CORE_VERSION = "0.1.0";
```

### Comandos

```bash
cd Librery_git_work_tree
pnpm install
pnpm build
git init
git add .
git commit -m "chore: init monorepo with pnpm workspaces"
```

**Verificación:** `pnpm build` termina sin errores.

**Entregable:** monorepo inicializado + primer commit del proyecto.

---

## Paso 2 — Package git-core: tipos y esqueleto

**Objetivo:** Contratos definidos antes de la lógica.

### Instalar dependencia

```bash
pnpm add simple-git --filter @librery/git-core
pnpm add -D vitest --filter @librery/git-core
```

### Archivos a crear

| Archivo | Propósito |
|---|---|
| `packages/git-core/src/types.ts` | Tipos compartidos |
| `packages/git-core/src/GitService.ts` | Clase principal |
| `packages/git-core/src/index.ts` | Re-exports |

### Contenido `types.ts`

```typescript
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
```

### Contenido `GitService.ts` (esqueleto)

```typescript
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
```

### Contenido `index.ts`

```typescript
export * from "./types.js";
export { GitService } from "./GitService.js";
export const GIT_CORE_VERSION = "0.1.0";
```

**Verificación:**

```bash
pnpm build
node -e "import('@librery/git-core').then(m => console.log(m.GIT_CORE_VERSION))"
```

**Commit sugerido:** `feat(git-core): add types and GitService skeleton`

---

## Paso 3 — GitService: solo lectura

Implementar **un método a la vez**. Probar cada uno contra el repo de prueba del Paso 0.

### 3.1 — `isRepo()` + constructor

Ya implementado en el esqueleto. Verificar:

```typescript
const svc = new GitService("C:/ruta/test-repo");
console.log(await svc.isRepo()); // true
```

### 3.2 — `getCurrentBranch()`

```typescript
async getCurrentBranch(): Promise<string> {
  const summary = await this.git.branch();
  return summary.current;
}
```

**Test:** debe devolver `"main"` (o la rama activa).

### 3.3 — `listBranches()`

```typescript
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
```

**Test:** crear 2–3 ramas y listarlas.

### 3.4 — `getWorkingTree()`

Usar `git.status()` y mapear:

| Campo simple-git | Status |
|---|---|
| `modified` | `"modified"` |
| `created` | `"added"` |
| `deleted` | `"deleted"` |
| `not_added` | `"untracked"` |
| `staged` | `"staged"` |

```typescript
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
```

**Test:** modificar archivo → aparece `modified`. Hacer `git add` → aparece `staged`.

### 3.5 — `getCommitGraph(limit)`

Parser sobre log formateado:

```typescript
async getCommitGraph(limit = 100): Promise<CommitNode[]> {
  const log = await this.git.log([
    `--max-count=${limit}`,
    "--all",
    "--format=%H|%h|%s|%an|%aI|%P|%D",
  ]);

  return log.all.map((entry) => ({
    hash: entry.hash,
    shortHash: entry.hash.slice(0, 7),
    message: entry.message,
    author: entry.author_name,
    date: new Date(entry.date),
    parents: entry.refs ? [] : [], // usar entry.parents si disponible
    refs: parseRefs(entry.refs),
  }));
}

function parseRefs(refs: string): string[] {
  if (!refs) return [];
  return refs.split(",").map((r) => r.trim()).filter(Boolean);
}
```

> Nota: ajustar el parser según la salida real de `simple-git`. Probar con un repo que tenga merge commit (2 padres).

**Script de smoke test opcional:** `packages/git-core/scripts/smoke-test.ts`

```bash
pnpm tsx packages/git-core/scripts/smoke-test.ts C:/ruta/test-repo
```

**Commits sugeridos (uno por método):**

- `feat(git-core): add getCurrentBranch and listBranches`
- `feat(git-core): add getWorkingTree`
- `feat(git-core): add getCommitGraph parser`

**Entregable:** GitService de solo lectura probado.

---

## Paso 4 — GitService: escritura

Un método por commit. Validar inputs antes de ejecutar Git.

### Validaciones comunes

```typescript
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
```

### 4.1 — `stage(files)`

```typescript
async stage(files: string[]): Promise<void> {
  files.forEach(validateFilePath);
  await this.git.add(files);
}
```

### 4.2 — `unstage(files)`

```typescript
async unstage(files: string[]): Promise<void> {
  files.forEach(validateFilePath);
  await this.git.reset(["HEAD", ...files]);
}
```

### 4.3 — `commit(message)`

```typescript
async commit(message: string): Promise<void> {
  if (!message.trim()) {
    throw new GitError("El mensaje de commit no puede estar vacío");
  }
  await this.git.commit(message);
}
```

### 4.4 — `createBranch(name, fromRef)`

```typescript
async createBranch(name: string, fromRef: string): Promise<void> {
  validateBranchName(name);
  await this.git.branch([name, fromRef]);
}
```

### 4.5 — `checkout(ref)`

```typescript
async checkout(ref: string): Promise<void> {
  await this.git.checkout(ref);
}
```

### 4.6 — `merge(sourceBranch)`

```typescript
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
```

### Tabla de pruebas manuales

| Método | Acción de prueba | Resultado esperado |
|---|---|---|
| `stage` | Stage 1 archivo modificado | Aparece en staged |
| `unstage` | Unstage ese archivo | Vuelve a modified |
| `commit` | Commit con mensaje | Working tree limpio |
| `createBranch` | Crear rama en commit | Rama visible en listBranches |
| `checkout` | Cambiar a otra rama | getCurrentBranch actualizado |
| `merge` | Merge rama sin conflictos | Historial unificado |

**Entregable:** motor Git completo para MVP.

---

## Paso 5 — Package git-ui-react: base

**Objetivo:** Capa React que consume `@librery/git-core`.

### Estructura

```
packages/git-ui-react/
├── package.json
├── tsconfig.json
└── src/
    ├── index.ts
    ├── GitProvider.tsx
    └── hooks/
        └── useGit.ts
```

### Crear package

```bash
mkdir -p packages/git-ui-react/src/hooks
```

### `packages/git-ui-react/package.json`

```json
{
  "name": "@librery/git-ui-react",
  "version": "0.1.0",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "peerDependencies": {
    "react": "^18.0.0",
    "react-dom": "^18.0.0"
  },
  "dependencies": {
    "@librery/git-core": "workspace:*"
  },
  "scripts": {
    "build": "tsc"
  }
}
```

### Instalar deps

```bash
pnpm add react react-dom --filter @librery/git-ui-react
pnpm add -D @types/react @types/react-dom --filter @librery/git-ui-react
```

### `GitProvider.tsx`

```tsx
import React, { createContext, useCallback, useMemo, useState } from "react";
import { GitService } from "@librery/git-core";

interface GitContextValue {
  service: GitService;
  refreshKey: number;
  refresh: () => void;
}

export const GitContext = createContext<GitContextValue | null>(null);

interface GitProviderProps {
  repoPath: string;
  children: React.ReactNode;
}

export function GitProvider({ repoPath, children }: GitProviderProps) {
  const [refreshKey, setRefreshKey] = useState(0);

  const service = useMemo(() => new GitService(repoPath), [repoPath]);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  return (
    <GitContext.Provider value={{ service, refreshKey, refresh }}>
      {children}
    </GitContext.Provider>
  );
}
```

### `hooks/useGit.ts`

```tsx
import { useContext } from "react";
import { GitContext } from "../GitProvider.js";

export function useGit() {
  const ctx = useContext(GitContext);
  if (!ctx) throw new Error("useGit debe usarse dentro de GitProvider");
  return ctx;
}
```

**Verificación:** `pnpm build` compila git-core y git-ui-react.

**Commit sugerido:** `feat(git-ui): add GitProvider and useGit hook`

---

## Paso 6 — UI: FileTracker

**Objetivo:** Primera UI funcional — archivos trackeados + commit con mouse.

### Archivo `packages/git-ui-react/src/FileTracker.tsx`

Comportamiento:

- Tres secciones: **Sin seguimiento** | **Modificados** | **En stage**
- Click en fila → toggle stage/unstage
- Input de mensaje + botón **Commit**

Flujo:

```
useEffect → service.getWorkingTree() → render listas
click archivo → service.stage/unstage → refresh()
click Commit → service.commit(message) → refresh()
```

### Exportar en `index.ts`

```typescript
export { GitProvider } from "./GitProvider.js";
export { useGit } from "./hooks/useGit.js";
export { FileTracker } from "./FileTracker.js";
```

### Prueba manual (temporal, antes del playground)

Crear un script o mini-app que monte `<GitProvider repoPath="..."><FileTracker /></GitProvider>`.

**Verificación:**

1. Modificar archivo → aparece en Modificados
2. Click → pasa a En stage
3. Escribir mensaje + Commit → working tree limpio

**Commit sugerido:** `feat(git-ui): add FileTracker component`

---

## Paso 7 — UI: BranchGraph + ContextMenu

### Instalar gitgraph

```bash
pnpm add @gitgraph/react --filter @librery/git-ui-react
```

### Archivos

| Archivo | Propósito |
|---|---|
| `BranchGraph.tsx` | Renderiza grafo desde `getCommitGraph()` |
| `ContextMenu.tsx` | Menú al seleccionar nodo |
| `MergeDialog.tsx` | Selector de rama para merge (opcional en MVP) |

### Opciones del menú contextual

- **Crear rama aquí** → input nombre → `service.createBranch(name, commitHash)`
- **Checkout** → `service.checkout(ref)`
- **Merge desde…** → selector rama → `service.merge(branch)`

### Flujo

```
click nodo → ContextMenu visible
acción → GitService → refresh() → grafo y listas actualizados
```

**Verificación:**

1. Crear rama desde commit con mouse
2. Cambiar de rama (checkout)
3. Grafo se refresca correctamente

**Commit sugerido:** `feat(git-ui): add BranchGraph and ContextMenu`

---

## Paso 8 — App playground

**Objetivo:** Demo local completa con Vite.

### Estructura

```
apps/playground/
├── package.json
├── vite.config.ts
├── index.html
├── tsconfig.json
└── src/
    ├── main.tsx
    └── App.tsx
```

### Crear app

```bash
pnpm create vite apps/playground --template react-ts
```

Ajustar `package.json` del playground:

```json
{
  "dependencies": {
    "@librery/git-core": "workspace:*",
    "@librery/git-ui-react": "workspace:*",
    "react": "^18.0.0",
    "react-dom": "^18.0.0"
  },
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build"
  }
}
```

### Layout `App.tsx`

```
┌─────────────────────────────────────────────┐
│  Repo: [input ruta]  Rama: main  [Refresh]  │
├──────────────────┬──────────────────────────┤
│   BranchGraph    │      FileTracker         │
│   (izquierda)    │      (derecha)           │
└──────────────────┴──────────────────────────┘
```

### Comandos

```bash
pnpm install
pnpm dev
```

Abrir `http://localhost:5173`, pegar ruta del repo de prueba, probar flujo mouse-only.

**Commit sugerido:** `feat(playground): add vite demo app`

**Entregable:** MVP usable — grafo + archivos + acciones Git solo con mouse.

---

## Paso 9 — Fase 2 (después del MVP)

| Sub-paso | Qué implementar | Prioridad |
|---|---|---|
| 9.1 | `MergeDialog` + UI de conflictos | Alta |
| 9.2 | Listar archivos en conflicto post-merge | Alta |
| 9.3 | `getDiff(path)` — diff por archivo | Media |
| 9.4 | `fetch`, `pull`, `push` | Media |
| 9.5 | Paginación del grafo (`loadMore`, `-n 200`) | Baja |
| 9.6 | Confirmación doble en operaciones destructivas | Media |

---

## Orden de commits sugerido (referencia)

1. `chore: init monorepo with pnpm workspaces`
2. `feat(git-core): add types and GitService skeleton`
3. `feat(git-core): add getCurrentBranch and listBranches`
4. `feat(git-core): add getWorkingTree`
5. `feat(git-core): add getCommitGraph parser`
6. `feat(git-core): add stage, unstage, commit`
7. `feat(git-core): add createBranch and checkout`
8. `feat(git-core): add merge`
9. `feat(git-ui): add GitProvider and useGit hook`
10. `feat(git-ui): add FileTracker component`
11. `feat(git-ui): add BranchGraph and ContextMenu`
12. `feat(playground): add vite demo app`

---

## Tabla de dependencias — cuándo instalar

| Package | Paso | Destino |
|---|---|---|
| `typescript`, `@types/node` | 1 | raíz |
| `simple-git` | 2 | `@librery/git-core` |
| `vitest` | 2–3 | `@librery/git-core` |
| `react`, `react-dom`, `@types/react` | 5 | `@librery/git-ui-react` |
| `@gitgraph/react` | 7 | `@librery/git-ui-react` |
| `vite`, `@vitejs/plugin-react` | 8 | `playground` |

---

## Checklist rápido

- [ ] Paso 0: Node, pnpm, Git instalados + repo de prueba
- [ ] Paso 1: Monorepo compila
- [ ] Paso 2: Tipos + esqueleto GitService
- [ ] Paso 3: Lectura Git funciona (smoke test)
- [ ] Paso 4: Escritura Git funciona (stage, commit, branch, merge)
- [ ] Paso 5: GitProvider + useGit
- [ ] Paso 6: FileTracker operativo
- [ ] Paso 7: BranchGraph + menú contextual
- [ ] Paso 8: Playground demo completa
- [ ] Paso 9: Fase 2 (conflictos, diff, remoto)

---

## Próximo paso

Empezar por **Paso 0** y **Paso 1**. Cuando termines un paso, marca el todo correspondiente como completado en este archivo.
