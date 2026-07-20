---
name: Git UI — Pasos de implementación
overview: "Plan incremental paso a paso para construir la librería de interfaz Git. Cada paso es independiente y verificable. Implementar en orden; no avanzar hasta que el paso actual funcione."
todos:
  - id: paso-0-prerequisitos
    content: "Paso 0: Verificar Node 20+, pnpm/npm, Git for Windows y repo de prueba local"
    status: completed
  - id: paso-1-monorepo
    content: "Paso 1: Scaffold monorepo (pnpm workspaces, tsconfig, packages vacíos, build OK)"
    status: completed
  - id: paso-2-git-core-base
    content: "Paso 2: Package git-core — tipos, GitService esqueleto, instalar simple-git"
    status: completed
  - id: paso-3-gitservice-lectura
    content: "Paso 3: GitService solo lectura — isRepo, listBranches, getWorkingTree, getCommitGraph"
    status: completed
  - id: paso-4-gitservice-escritura
    content: "Paso 4: GitService escritura — stage, unstage, commit, createBranch, checkout, merge"
    status: completed
  - id: paso-5-git-ui-base
    content: "Paso 5: Package git-ui-react — GitProvider, useGit hook, peer deps React"
    status: completed
  - id: paso-6-file-tracker
    content: "Paso 6: Componente FileTracker — listas de archivos, stage/unstage, commit"
    status: completed
  - id: paso-7-branch-graph
    content: "Paso 7: BranchGraph + ContextMenu — grafo, crear rama, checkout, merge"
    status: completed
  - id: paso-8-playground
    content: "Paso 8: App playground con Vite — demo mouse-only contra repo real"
    status: completed
  - id: paso-9-fase-2
    content: "Paso 9 (fase 2): conflictos de merge, diff, fetch/pull/push, paginación del grafo"
    status: completed
  - id: paso-10-worktrees-agentes
    content: "Paso 10 (fase 3): Git worktrees — ramas paralelas para agentes IA (front/back), UI y merge"
    status: completed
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
  S10[Paso10_Worktrees_AgentesIA]

  S0 --> S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9 --> S10
```

---

## Glosario rápido — librerías y herramientas

Referencia de **qué hace cada cosa** antes de instalarla o ejecutarla.

| Nombre | Tipo | Qué hace |
|---|---|---|
| **Node.js** | Runtime | Ejecuta JavaScript/TypeScript fuera del navegador. Sin Node no puedes compilar ni correr el proyecto. |
| **pnpm** | Gestor de paquetes | Descarga librerías de npm y las organiza. En monorepos enlaza packages locales entre sí (`workspace:*`). Más rápido y eficiente en disco que npm. |
| **Git for Windows** | CLI de Git | El programa `git` real (commit, branch, merge…). `simple-git` no reemplaza Git: solo llama a este ejecutable por detrás. |
| **typescript** | Dev dependency | Compila `.ts` → `.js` y genera tipos (`.d.ts`). Te da autocompletado y detecta errores antes de ejecutar. |
| **@types/node** | Dev dependency | Tipos TypeScript para APIs de Node (`fs`, `path`, `process`…). Sin esto, TS no entiende funciones del sistema. |
| **simple-git** | Dependency | Wrapper de Node sobre el CLI de Git. Traduce `git.status()`, `git.commit()` etc. a comandos reales. Evita parsear texto manualmente en muchos casos. |
| **vitest** | Dev dependency | Framework de tests (similar a Jest). Corre pruebas rápidas sobre `GitService` sin abrir la UI. |
| **tsx** | Dev dependency (opcional) | Ejecuta archivos `.ts` directamente sin compilar primero. Útil para scripts de smoke test. |
| **react** | Dependency / peer | Librería UI: componentes, estado, re-render. Base de toda la interfaz visual. |
| **react-dom** | Dependency / peer | Conecta React al DOM del navegador (`render`). React solo define componentes; react-dom los pinta en pantalla. |
| **@types/react** | Dev dependency | Tipos TS para React (`FC`, props, hooks…). |
| **@types/react-dom** | Dev dependency | Tipos TS para react-dom. |
| **@gitgraph/react** | Dependency | Componente React que dibuja el árbol de commits/ramas (líneas, nodos, merges). Evita construir el grafo SVG a mano. |
| **vite** | Dev dependency | Servidor de desarrollo + bundler. Arranca la app en el navegador con hot reload (recarga al guardar). |
| **@vitejs/plugin-react** | Dev dependency | Plugin de Vite para JSX/TSX y Fast Refresh de React. |
| **workspace:\*** | Convención pnpm | Enlaza un package del monorepo con otro localmente, sin publicar en npm. Ej: `@librery/git-ui-react` usa `@librery/git-core` de `packages/git-core`. |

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

**Qué hace cada comando del repo de prueba:**

| Comando | Qué hace |
|---|---|
| `mkdir test-repo && cd test-repo` | Crea carpeta nueva y entra en ella. Será el repo donde pruebas `GitService`. |
| `git init` | Inicializa un repositorio Git vacío (crea carpeta `.git`). |
| `echo "hello" > file.txt` | Crea un archivo de texto para tener algo que trackear. |
| `git add .` | Marca todos los archivos nuevos/modificados para el próximo commit (staging). |
| `git commit -m "initial"` | Guarda una snapshot permanente del estado actual en el historial. |
| `echo "change" >> file.txt` | Modifica el archivo (generará estado "modified" al probar). |
| `git checkout -b feature/test` | Crea rama `feature/test` y cambia a ella en un solo paso. |
| `git commit -am "feature commit"` | Stage automático de archivos ya trackeados + commit (`-a`) con mensaje (`-m`). |
| `git checkout main` | Vuelve a la rama principal (puede ser `master` según tu Git). |

**Comandos de verificación del entorno:**

| Comando | Qué hace |
|---|---|
| `node -v` | Muestra versión de Node. Debe ser 20 o superior. |
| `pnpm -v` | Muestra versión de pnpm. Confirma que el gestor de paquetes está instalado. |
| `git --version` | Muestra versión de Git. Confirma que `simple-git` podrá invocar el CLI. |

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

**Qué hace cada script y dependencia del `package.json` raíz:**

| Entrada | Qué hace |
|---|---|
| `"build": "pnpm -r run build"` | `-r` = recursive. Ejecuta `build` en **todos** los packages del monorepo. |
| `"dev": "pnpm --filter playground dev"` | Solo arranca el script `dev` del package llamado `playground` (cuando exista en Paso 8). |
| `"test": "pnpm -r run test"` | Ejecuta tests en todos los packages que tengan script `test`. |
| `typescript` | Compilador TS compartido por todo el monorepo. |
| `@types/node` | Tipos para Node en packages que usen APIs del sistema (rutas, procesos). |

### Archivo `pnpm-workspace.yaml`

```yaml
packages:
  - "packages/*"
  - "apps/*"
```

**Qué hace:** Le dice a pnpm qué carpetas son packages del monorepo. Todo lo que esté en `packages/` o `apps/` se trata como proyecto independiente pero enlazado al resto.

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

**Qué hace cada opción relevante:**

| Opción | Qué hace |
|---|---|
| `target: ES2022` | JavaScript generado compatible con Node/modern browsers recientes. |
| `module: NodeNext` | Usa módulos ESM nativos de Node (`import`/`export`). |
| `strict: true` | Modo estricto TS: más errores en compile-time, menos bugs en runtime. |
| `declaration: true` | Genera `.d.ts` para que otros packages importen tipos de tu librería. |
| `outDir` / `rootDir` | (en packages hijos) De dónde lee TS y dónde escribe el JS compilado (`dist/`). |

### Archivo `.gitignore`

```
node_modules/
dist/
*.log
.env
.DS_Store
```

**Qué hace:** Archivos/carpetas que Git **no** debe versionar. `node_modules/` y `dist/` se regeneran con `pnpm install` y `pnpm build`.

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

**Qué hace cada script de git-core:**

| Script | Qué hace |
|---|---|
| `"build": "tsc"` | Invoca el compilador TypeScript: lee `src/` y escribe JavaScript + `.d.ts` en `dist/`. |
| `"test": "vitest run"` | Ejecuta todos los tests una vez y termina (no queda en modo watch). |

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

**Qué hace cada comando:**

| Comando | Qué hace |
|---|---|
| `cd Librery_git_work_tree` | Entra en la carpeta raíz del proyecto. |
| `pnpm install` | Lee todos los `package.json`, descarga dependencias a `node_modules/` y enlaza workspaces locales. |
| `pnpm build` | Compila TypeScript de todos los packages → genera carpetas `dist/`. |
| `git init` | Convierte esta carpeta en repo Git (para versionar **tu librería**, distinto del repo de prueba del Paso 0). |
| `git add .` | Prepara todos los archivos nuevos para el primer commit. |
| `git commit -m "..."` | Guarda el estado inicial del monorepo en el historial. |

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

**Qué hace cada comando:**

| Comando | Qué hace |
|---|---|
| `pnpm add simple-git --filter @librery/git-core` | Instala `simple-git` **solo** en el package `@librery/git-core` y lo añade a su `dependencies`. Será el motor que ejecuta Git por detrás. |
| `pnpm add -D vitest --filter @librery/git-core` | `-D` = devDependency. Instala Vitest solo en git-core para escribir tests unitarios (no va al producto final). |
| `--filter @librery/git-core` | Limita la operación a ese package del monorepo; no instala en playground ni en git-ui-react. |

**Qué hace `simple-git` en tu código:** expone métodos como `git.status()`, `git.log()`, `git.commit()` que internamente ejecutan `git status`, `git log`, etc. en la carpeta `repoPath`.

**Qué hace `vitest`:** corre archivos `*.test.ts` para validar que `GitService` devuelve lo esperado sin abrir el navegador.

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

**Qué hace cada comando de verificación:**

| Comando | Qué hace |
|---|---|
| `pnpm build` | Compila git-core; si hay errores de tipos en `GitService.ts`, falla aquí. |
| `node -e "import(...)"` | Ejecuta JS en una línea: importa tu package compilado y imprime la versión. Confirma que el export funciona. |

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
pnpm add -D tsx --filter @librery/git-core
pnpm tsx packages/git-core/scripts/smoke-test.ts C:/ruta/test-repo
```

**Qué hace cada comando:**

| Comando | Qué hace |
|---|---|
| `pnpm add -D tsx` | Instala `tsx`: ejecuta `.ts` directo sin paso de build previo. Ideal para scripts de prueba rápida. |
| `pnpm tsx ... smoke-test.ts C:/ruta/test-repo` | Corre el script pasándole la ruta del repo de prueba. El script debe instanciar `GitService` y llamar métodos de lectura. |

**Qué hace cada método GitService (solo lectura) — equivalente CLI:**

| Método | Comando Git equivalente |
|---|---|
| `isRepo()` | Comprueba si existe `.git` en la carpeta. |
| `getCurrentBranch()` | `git branch --show-current` |
| `listBranches()` | `git branch` (lista ramas locales) |
| `getWorkingTree()` | `git status` (archivos modified/staged/untracked) |
| `getCommitGraph()` | `git log --all` (historial de commits para el grafo) |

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

**Qué hace cada método GitService (escritura) — equivalente CLI:**

| Método | Comando Git equivalente |
|---|---|
| `stage(files)` | `git add <archivo>` — mete archivos en staging (preparados para commit). |
| `unstage(files)` | `git restore --staged <archivo>` — saca del staging sin borrar cambios en disco. |
| `commit(message)` | `git commit -m "mensaje"` — crea commit con lo que está en staging. |
| `createBranch(name, fromRef)` | `git branch <nombre> <commit>` — crea rama apuntando a un commit. |
| `checkout(ref)` | `git checkout <rama>` o `git switch <rama>` — cambia rama activa. |
| `merge(sourceBranch)` | `git merge <rama>` — fusiona otra rama en la actual. |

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

**Qué hace:** Crea la estructura de carpetas del package UI. En Windows PowerShell puedes usar `mkdir packages\git-ui-react\src\hooks -Force` si `-p` no funciona.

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

**Qué hace cada comando:**

| Comando | Qué hace |
|---|---|
| `pnpm add react react-dom` | Instala React y react-dom como dependencias de producción del package UI. |
| `pnpm add -D @types/react @types/react-dom` | Tipos TS para JSX, hooks y DOM; solo desarrollo, no se publican al usuario final. |
| `"@librery/git-core": "workspace:*"` | (en package.json) Enlaza git-core **local** del monorepo; cambios en git-core se ven al instante sin publicar en npm. |

**Qué hace cada archivo React:**

| Archivo | Qué hace |
|---|---|
| `GitProvider.tsx` | Crea una instancia de `GitService` para una ruta de repo y la comparte a todos los componentes hijos vía Context. |
| `useGit.ts` | Hook para acceder a `service`, `refresh()` y `refreshKey` desde cualquier componente hijo. |
| `refresh()` | Fuerza re-fetch de datos Git tras una acción (commit, checkout…) para actualizar la UI. |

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

**Qué hace cada parte del flujo:**

| Paso | Qué hace |
|---|---|
| `useEffect` + `getWorkingTree()` | Al montar el componente (o al cambiar `refreshKey`), pide a Git la lista actual de archivos modificados/staged/untracked. |
| Click en archivo → `stage`/`unstage` | Un clic mueve el archivo entre "modificado" y "en stage" sin escribir `git add` en terminal. |
| `refresh()` | Tras cada acción, incrementa `refreshKey` para que React vuelva a leer el estado Git y repinte las listas. |
| Click Commit → `commit(message)` | Crea el commit con lo staged y limpia el área de staging si todo fue commiteado. |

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

**Qué hace:**

| Comando / librería | Qué hace |
|---|---|
| `pnpm add @gitgraph/react` | Instala componentes React que dibujan el árbol visual de commits (líneas, merges, etiquetas de rama). Tú le pasas datos de `getCommitGraph()` y él renderiza el SVG/Canvas. |
| `@gitgraph/react` | No ejecuta Git; solo **visualiza**. La lógica sigue en `GitService`. |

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

**Qué hace:**

| Comando | Qué hace |
|---|---|
| `pnpm create vite apps/playground --template react-ts` | Genera una app React+TypeScript con Vite en `apps/playground/`: `index.html`, `vite.config`, componentes base. Es la **demo** para probar tu librería en el navegador. |
| `--template react-ts` | Usa plantilla con React y TypeScript ya configurados. |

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

**Qué hace cada comando:**

| Comando | Qué hace |
|---|---|
| `pnpm install` | Reinstala/enlaza dependencias tras añadir playground y `workspace:*` a git-core y git-ui-react. |
| `pnpm dev` | (desde raíz, script `"dev": "pnpm --filter playground dev"`) Arranca Vite: servidor local con hot reload. |
| `pnpm --filter playground dev` | Equivalente directo: solo levanta la app demo. |

**Qué hace Vite al arrancar:** sirve la app en `http://localhost:5173`, recompila al guardar archivos, permite probar BranchGraph + FileTracker en el navegador.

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

**Prerequisito recomendado:** Paso 8 (MVP) completo. Paso 9.1–9.2 (merge + conflictos) muy recomendado antes del Paso 10.

---

## Paso 10 — Worktrees y ramas paralelas (agentes IA)

**Objetivo:** Permitir trabajar en **varias ramas a la vez**, cada una en su **carpeta (worktree)**, ideal para flujos con agentes de IA (ej. uno en front, otro en back) y unir el trabajo al final desde la interfaz.

### Concepto

Un **git worktree** es una segunda (o tercera…) carpeta de trabajo enlazada al **mismo** `.git`. Cada worktree puede tener una **rama distinta** checked out sin hacer `checkout` constante en una sola carpeta.

```mermaid
flowchart LR
  subgraph repo [Mismo repositorio .git]
    Main[main]
    Front[feature/front]
    Back[feature/back]
  end
  subgraph carpetas [Carpetas en disco]
    W0[proyecto/]
    W1[proyecto-front/]
    W2[proyecto-back/]
  end
  subgraph agentes [Agentes IA]
    A0[Usuario o integracion]
    A1[Agente front]
    A2[Agente back]
  end
  W0 --> Main
  W1 --> Front
  W2 --> Back
  A0 --> W0
  A1 --> W1
  A2 --> W2
  Front --> Merge[merge a main]
  Back --> Merge
```

**Por qué encaja con esta librería:** `GitService` ya recibe `repoPath`. Cada worktree = un `repoPath` distinto → misma API, distinta instancia.

| Comando Git manual | Qué hace |
|---|---|
| `git worktree add ../proyecto-front -b feature/front` | Crea carpeta nueva + rama nueva |
| `git worktree add ../proyecto-back -b feature/back` | Segundo worktree en paralelo |
| `git worktree list` | Lista worktrees activos, rama y ruta |
| `git worktree remove ../proyecto-front` | Elimina worktree (carpeta debe estar limpia) |

---

### 10.1 — Tipos en `types.ts`

Agregar en `packages/git-core/src/types.ts`:

```typescript
export interface Worktree {
  path: string;       // ruta absoluta de la carpeta del worktree
  branch: string;     // rama checked out ahí (o "detached" + commit)
  commit: string;     // HEAD actual (hash corto)
  isMain: boolean;    // true si es el worktree principal del repo
}
```

**Qué hace:** Modelo de datos para listar worktrees en UI y scripts.

---

### 10.2 — GitService: métodos worktree

Implementar **uno por commit**, igual que Pasos 3–4.

#### `listWorktrees(): Promise<Worktree[]>`

**Git por detrás:** `git worktree list --porcelain`

**Lógica:**

1. Ejecutar `this.git.raw(['worktree', 'list', '--porcelain'])`
2. Parsear bloques `worktree` / `branch` / `HEAD` del output
3. Mapear a `Worktree[]`
4. Marcar `isMain: true` en el que coincide con `this.repoPath` (normalizado)

**Verificar:**

```bash
git worktree list
```

Debe coincidir con lo que devuelve el método.

#### `addWorktree(path, branch, options?): Promise<void>`

**Git por detrás:**

- Rama nueva: `git worktree add <path> -b <branch>`
- Rama existente: `git worktree add <path> <branch>`

**Lógica:**

1. Validar `path` (no `..`, carpeta padre debe existir)
2. Validar nombre de rama (`validateBranchName`)
3. Si `createBranch: true` → `-b branch`
4. Ejecutar `this.git.raw([...])`

**Parámetros sugeridos:**

```typescript
async addWorktree(
  worktreePath: string,
  branch: string,
  options?: { createBranch?: boolean; baseRef?: string }
): Promise<void>
```

#### `removeWorktree(worktreePath: string, force?: boolean): Promise<void>`

**Git por detrás:** `git worktree remove <path>` o `--force` si hay cambios.

**Lógica:**

1. Validar que no sea el worktree principal (o pedir confirmación en UI)
2. `this.git.raw(['worktree', 'remove', worktreePath, ...(force ? ['--force'] : [])])`

**Commit sugerido:** `feat(git-core): add worktree list, add and remove`

---

### 10.3 — Script de prueba: flujo agente front + back

Crear `packages/git-core/scripts/test-worktrees-agents.ts`:

```typescript
import { basename, dirname, join } from "node:path";
import { GitService } from "../src/GitService.js";

const mainRepo = process.argv[2];
if (!mainRepo) {
  console.error("Uso: pnpm tsx scripts/test-worktrees-agents.ts <RUTA_REPO>");
  process.exit(1);
}

const parent = dirname(mainRepo);
const repoName = basename(mainRepo);
const frontPath = join(parent, `${repoName}-front`);
const backPath = join(parent, `${repoName}-back`);

async function main() {
  const git = new GitService(mainRepo);

  // 1. Crear worktrees para agentes
  await git.addWorktree(frontPath, "agent/front", { createBranch: true });
  await git.addWorktree(backPath, "agent/back", { createBranch: true });

  // 2. Listar
  console.log("Worktrees:", await git.listWorktrees());

  // 3. Simular trabajo de cada agente (instancias separadas)
  const frontGit = new GitService(frontPath);
  const backGit = new GitService(backPath);

  console.log("Front rama:", await frontGit.getCurrentBranch()); // agent/front
  console.log("Back rama:", await backGit.getCurrentBranch());   // agent/back

  // 4. Merge a main desde repo principal (descomentar al probar)
  // await git.checkout("main");
  // await git.merge("agent/front");
  // await git.merge("agent/back");

  // 5. Limpiar (descomentar al final)
  // await git.removeWorktree(frontPath);
  // await git.removeWorktree(backPath);
}

main();
```

**Qué hace cada parte:**

| Paso | Simula |
|---|---|
| `addWorktree` × 2 | Usuario crea espacios para agente front y back |
| `new GitService(frontPath)` | Agente IA abre su carpeta y trabaja solo ahí |
| `getCurrentBranch` | Cada agente ve su rama sin interferir |
| `merge` | Unir trabajo en `main` desde la UI o script |

**Correr:**

```bash
pnpm --filter @librery/git-core exec tsx scripts/test-worktrees-agents.ts C:/ruta/repo-prueba
```

**Verificación manual en terminal:**

```bash
git worktree list
git -C C:/ruta/repo-front branch --show-current
git -C C:/ruta/repo-back branch --show-current
```

---

### 10.4 — UI: `WorktreePanel` (git-ui-react)

**Objetivo:** Ver y gestionar worktrees desde la interfaz.

**Componente:** `packages/git-ui-react/src/WorktreePanel.tsx`

**UI mínima:**

```
┌─ Worktrees ─────────────────────────────────────┐
│ [+ Nuevo worktree]                              │
├─────────────────────────────────────────────────┤
│ ● main          C:/proyecto/          [principal]│
│ ○ agent/front   C:/proyecto-front/    [Abrir]   │
│ ○ agent/back    C:/proyecto-back/     [Abrir]   │
└─────────────────────────────────────────────────┘
```

**Acciones con mouse:**

- **+ Nuevo worktree** → diálogo: ruta, nombre de rama, checkbox "crear rama nueva"
- **Abrir** → cambiar `repoPath` del `GitProvider` a esa carpeta (grafo + FileTracker se actualizan)
- **Eliminar** → `removeWorktree` con confirmación

**Flujo:**

```
WorktreePanel → listWorktrees() → render lista
click Abrir → GitProvider repoPath = worktree.path → refresh grafo + FileTracker
```

**Commit sugerido:** `feat(git-ui): add WorktreePanel`

---

### 10.5 — Playground: modo multi-worktree

Extender `App.tsx`:

```
┌──────────────────────────────────────────────────────────────┐
│ Repo: [main ▼]  Worktrees: [lista]  Rama: agent/front        │
├──────────────┬─────────────────────┬─────────────────────────┤
│ WorktreePanel│ BranchGraph         │ FileTracker             │
│ (izq)        │ (centro)            │ (der)                   │
└──────────────┴─────────────────────┴─────────────────────────┘
```

**Flujo de prueba completo (agentes IA):**

1. Abrir playground apuntando al repo principal.
2. Crear worktree `agent/front` y `agent/back` desde el panel.
3. Seleccionar worktree front → modificar archivo en esa carpeta → stage + commit.
4. Cambiar a worktree back → otro archivo → stage + commit.
5. Volver a `main` → merge `agent/front` → merge `agent/back`.
6. Ver grafo con las 3 ramas convergiendo.

**Escenario de prueba sin agentes reales:**

| Agente | Carpeta | Rama | Archivo a tocar |
|---|---|---|---|
| Front | `proyecto-front/` | `agent/front` | `src/App.tsx` |
| Back | `proyecto-back/` | `agent/back` | `src/api.ts` |

Cada uno hace commit en su worktree. El merge se hace desde `main` en el repo principal.

**Commit sugerido:** `feat(playground): add multi-worktree layout and agent flow demo`

---

### 10.6 — Integración con agentes IA (Cursor / externos)

**No es código obligatorio del MVP** — es el **caso de uso** que habilita el Paso 10:

1. Usuario crea worktrees desde la UI (front / back).
2. Abre **dos ventanas de Cursor** (o dos agentes) cada una en su carpeta worktree.
3. Cada agente commitea en su rama sin conflictos de working tree.
4. Usuario vuelve al playground / extensión y ve:
   - Grafo con ramas paralelas
   - FileTracker por worktree
   - Botón merge para unir

**Documentar en README o notas:** rutas de worktree + rama asignada por agente.

---

### Tabla resumen Paso 10

| Sub-paso | Qué | Dónde |
|---|---|---|
| 10.1 | Tipo `Worktree` | `types.ts` |
| 10.2 | `listWorktrees`, `addWorktree`, `removeWorktree` | `GitService.ts` |
| 10.3 | Script prueba front/back | `scripts/test-worktrees-agents.ts` |
| 10.4 | Panel UI worktrees | `WorktreePanel.tsx` |
| 10.5 | Playground multi-worktree | `apps/playground` |
| 10.6 | Flujo documentado agentes IA | README / notas |

---

### Comandos Git de referencia (Paso 10)

```bash
# Crear worktrees (equivalente a addWorktree)
git worktree add ../mi-proyecto-front -b agent/front
git worktree add ../mi-proyecto-back -b agent/back

# Ver todos
git worktree list

# Trabajar en cada uno (cada agente en su carpeta)
cd ../mi-proyecto-front && git status
cd ../mi-proyecto-back && git status

# Unir en main (desde repo principal)
cd ../mi-proyecto
git checkout main
git merge agent/front
git merge agent/back

# Limpiar
git worktree remove ../mi-proyecto-front
git worktree remove ../mi-proyecto-back
```

---

### Verificación final Paso 10

- [ ] `listWorktrees()` coincide con `git worktree list`
- [ ] Dos worktrees creados con ramas distintas
- [ ] `GitService(rutaFront)` y `GitService(rutaBack)` devuelven ramas correctas
- [ ] Commits independientes en cada worktree visibles en el grafo
- [ ] Merge de ambas ramas a `main` desde UI o script
- [ ] `removeWorktree` limpia sin romper el repo principal

**Entregable:** Flujo completo **multi-rama / multi-carpeta** para agentes IA, visible y operable desde la interfaz.

**Commits sugeridos:**

- `feat(git-core): add Worktree type and worktree methods`
- `feat(git-core): add test-worktrees-agents script`
- `feat(git-ui): add WorktreePanel`
- `feat(playground): multi-worktree agent demo`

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
13. `feat(git-core): add worktree methods`
14. `feat(git-ui): add WorktreePanel`
15. `feat(playground): multi-worktree agent demo`

---

## Tabla de dependencias — cuándo instalar y qué hace

| Package | Paso | Destino | Qué hace |
|---|---|---|---|
| `typescript` | 1 | raíz | Compila TS → JS en todo el monorepo. |
| `@types/node` | 1 | raíz | Tipos para APIs de Node (rutas, fs, process). |
| `simple-git` | 2 | `@librery/git-core` | Ejecuta comandos Git desde Node; base del `GitService`. |
| `vitest` | 2–3 | `@librery/git-core` | Tests automatizados del motor Git. |
| `tsx` | 3 (opcional) | `@librery/git-core` | Ejecuta scripts `.ts` de smoke test sin build previo. |
| `react` | 5 | `@librery/git-ui-react` | Librería de componentes UI. |
| `react-dom` | 5 | `@librery/git-ui-react` | Renderiza React en el navegador. |
| `@types/react` | 5 | `@librery/git-ui-react` | Tipos TS para React. |
| `@types/react-dom` | 5 | `@librery/git-ui-react` | Tipos TS para react-dom. |
| `@gitgraph/react` | 7 | `@librery/git-ui-react` | Dibuja el árbol visual de commits/ramas. |
| `vite` | 8 | `playground` | Servidor dev + bundler para la demo. |
| `@vitejs/plugin-react` | 8 | `playground` | Soporte React/TSX y Fast Refresh en Vite. |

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
- [x] Paso 9: Fase 2 (conflictos, diff, remoto)
- [x] Paso 10: Worktrees + ramas paralelas para agentes IA

---

## Próximo paso

Empezar por **Paso 0** y **Paso 1**. Cuando termines un paso, marca el todo correspondiente como completado en este archivo.

**Paso 10** (worktrees / agentes IA) requiere MVP (Paso 8) y conviene tener merge básico (Paso 9) antes de probar unir ramas de front y back.
