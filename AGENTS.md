# AGENTS.md — Librery Git Work Tree

Contexto para el asistente de Cursor en este repositorio.

---

## Resumen

Monorepo TypeScript con una **UI React para Git operable con mouse**: grafo de commits/ramas, acciones contextuales (crear rama, checkout, merge) y panel de archivos (stage, unstage, commit). La lógica Git vive en `GitService` (`simple-git` → CLI `git`).

---

## Planes de referencia

| Plan | Uso |
|---|---|
| [git_ui_implementation_steps.plan.md](.cursor/plans/git_ui_implementation_steps.plan.md) | **Fuente principal** — pasos 0–9, comandos, dependencias explicadas, código de ejemplo |
| [git_ui_library_2b78d6eb.plan.md](.cursor/plans/git_ui_library_2b78d6eb.plan.md) | Visión general, arquitectura, viabilidad, fases MVP vs fase 2 |

**Regla:** implementar **paso a paso**. No saltar pasos. Verificar cada uno antes de continuar.

---

## Progreso actual

| Paso | Descripción | Estado |
|---|---|---|
| 0 | Prerequisitos (Node, pnpm, Git, repo de prueba) | Hecho |
| 1 | Monorepo scaffold | Hecho |
| 2 | Tipos + esqueleto `GitService` + `simple-git` | Hecho |
| 3 | GitService lectura | Hecho |
| 4 | GitService escritura | Hecho (falta smoke test manual) |
| 5 | `git-ui-react` base (`GitProvider`, `useGit`) | Hecho |
| 6 | `FileTracker` | Hecho |
| 7 | `BranchGraph` + `ContextMenu` | **Hecho** |
| 8 | Playground (Vite) | Hecho |
| 9 | Fase 2 (conflictos, diff, remoto) | Pendiente |
| 10 | Worktrees / agentes IA | Pendiente |

**Lo que ya existe:**

```
Librery_git_work_tree/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── .gitignore
├── packages/git-core/
│   └── src/… GitService (lectura + escritura)
├── packages/git-ui-react/
│   └── src/… GitProvider, useGit, FileTracker, BranchGraph, ContextMenu
└── apps/playground/
    ├── vite.config.ts          # API /api/git (Node + GitService)
    └── src/
        ├── App.tsx
        ├── ApiGitService.ts    # cliente HTTP para el browser
        └── main.tsx
```

**Estructura objetivo:**

```
Librery_git_work_tree/
├── packages/
│   ├── git-core/               # @librery/git-core
│   └── git-ui-react/           # @librery/git-ui-react
└── apps/
    └── playground/             # demo Vite
```

---

## Arquitectura

```mermaid
flowchart LR
  subgraph ui [git-ui-react]
    BranchGraph[BranchGraph]
    FileTracker[FileTracker]
    ContextMenu[ContextMenu]
    GitProvider[GitProvider]
  end
  subgraph core [git-core]
    GitService[GitService]
  end
  subgraph system [Sistema]
    GitCLI[git CLI]
  end
  BranchGraph --> GitProvider
  FileTracker --> GitProvider
  ContextMenu --> GitProvider
  GitProvider --> GitService
  GitService --> GitCLI
```

| Capa | Package | Responsabilidad |
|---|---|---|
| Motor | `@librery/git-core` | Git, parsers, validación, errores tipados. Sin React. |
| UI | `@librery/git-ui-react` | Componentes, Context, hooks. Consume `GitService`. |
| Demo | `apps/playground` | App local para probar. No se publica. |

---

## Stack

| Tecnología | Rol |
|---|---|
| TypeScript | Todo el código |
| pnpm workspaces | Monorepo (`workspace:*` enlaza packages locales) |
| simple-git | Wrapper del CLI `git` en `git-core` |
| React 18 | UI en `git-ui-react` |
| @gitgraph/react | Grafo visual (solo render, no ejecuta Git) |
| Vite | Dev server del playground |
| vitest | Tests de `GitService` |

**Requisito:** Git instalado y en PATH (Git for Windows en Windows).

**Dependencias npm:** instalar con `pnpm add`. No hace falta fork de `simple-git` ni `@gitgraph/react`.

---

## Convenciones

### git-core

- `GitService` → `packages/git-core/src/GitService.ts`
- Tipos → `packages/git-core/src/types.ts` (`CommitNode`, `Branch`, `TrackedFile`, `MergeResult`, `GitError`)
- Imports ESM con extensión `.js` en rutas relativas
- Validar nombres de rama y rechazar rutas con `..`
- Errores de negocio → `GitError` con mensaje en **español**
- `simpleGit(repoPath)` en el constructor

### git-ui-react

- `GitProvider(repoPath)` expone `{ service, refresh, refreshKey }`
- `useGit()` solo dentro de `GitProvider`
- Llamar `refresh()` tras cada mutación Git
- Componentes: `FileTracker`, `BranchGraph`, `ContextMenu`, `MergeDialog` (fase 2)
- Peer deps: `react`, `react-dom`

### Commits

Estilo convencional, ej. `feat(git-core): add getWorkingTree`. **No crear commits** salvo que el usuario lo pida.

### Idioma

- Usuario y mensajes `GitError`: **español**
- Código y commits: **inglés**

---

## GitService — API objetivo

```typescript
interface GitService {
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
```

Implementar **un método a la vez** (pasos 3–4 del plan). Equivalencias CLI en el plan de implementación.

---

## Cómo ayudar

### Paso concreto

1. Leer el paso en `git_ui_implementation_steps.plan.md`
2. Revisar qué archivos ya existen (no duplicar)
3. Instrucciones acotadas a ese paso + cómo verificar

### Implementar por el usuario

- Lógica Git en `git-core`, UI en `git-ui-react`
- Cambios mínimos; no adelantar pasos (ej. `@gitgraph/react` solo en paso 7)
- Sin over-engineering

### Errores

Comprobar: Git instalado, `pnpm install`, `pnpm build`, ruta del repo de prueba válida.

### Fuera del MVP (paso 9 / fase 2)

Conflictos de merge en UI, diff por archivo, fetch/pull/push, extensión VS Code/Electron. Solo si el usuario lo pide explícitamente.

---

## Comandos del monorepo

| Comando | Qué hace |
|---|---|
| `pnpm install` | Instala deps y enlaza workspaces |
| `pnpm build` | Compila todos los packages → `dist/` |
| `pnpm dev` | Playground (paso 8) |
| `pnpm add <pkg> --filter @librery/git-core` | Dep solo en git-core |
| `pnpm add <pkg> --filter @librery/git-ui-react` | Dep solo en git-ui-react |
