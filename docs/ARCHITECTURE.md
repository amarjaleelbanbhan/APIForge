# Architecture

APIForge is a client-side Next.js (App Router) application. All compilation, storage and validation happen in the browser. There is no backend, database, authentication or analytics, and no environment variables are required.

## Layout

```text
src/
  compiler/        Framework-free compiler (see COMPILER_PIPELINE.md). Public API: src/compiler/index.ts
  config/          Sample contracts, documentation examples, the EBNF grammar text
  lib/
    storage/       Workspace persistence (localStorage) and project import/export, validated with zod
    downloads/     Download and clipboard helpers
    theme.ts       Theme bootstrap and persistence
    utilities/     usePersistentState (panel sizes etc.)
  components/
    providers/     WorkspaceProvider: application state
    layout/        AppShell, Sidebar, theme toggle, notices
    editor/        Monaco integration (APIForge language, themes, read-only and JSON viewers)
    workspace/     Workspace page (editor + output panels)
    compiler/      Pipeline, token, AST, IR, semantic and history inspectors
    diagnostics/   Problems list
    artifacts/     Artifact viewer, artifacts page, scenario runner
    playground/    Contract validation playground
    ui/            Buttons, tabs, dialog, splitter, tree, status
  app/             Routes: /workspace, /artifacts, /playground, /documentation (/ redirects to /workspace)
tests/             Vitest unit/integration/UI tests and Playwright E2E tests
scripts/           copy-monaco.mjs
```

## Compiler boundary

Components import the compiler only through `@/compiler`. The compiler never imports React, Next or browser APIs (`performance.now` is used only when it exists), so the Vitest suite runs it directly in Node.

## State

`WorkspaceProvider` (`components/providers/workspace-provider.tsx`) owns:

| State | Persistence | Notes |
|---|---|---|
| projects, files, active ids | localStorage `apiforge.workspace.v1` | validated by `workspaceSchema` on read and before every write |
| drafts (unsaved editor text) | memory | per file id; `isDirty` = draft differs from saved content |
| compilations | memory | per file id; each result stores the exact source it compiled |
| history | memory | last 50 compilations this session |
| storage status | memory | `ready`, `unavailable` (memory-only mode) or `error` |

Derived invariants:

- **Stale outputs.** `activeStale` is true when the active file's current text (draft or saved) differs from `compilation.source`. Every artifact view, the playground and the sidebar show an "Outdated" indicator in that case.
- **Compile uses the newest text.** Compiling reads straight from the mounted Monaco editor when it shows the active file, otherwise from the draft.
- **Validated writes.** `commit()` validates and persists before applying a change. A change that breaks a limit is rejected with a message, so stored data always reloads. A storage failure (quota) rejects edits; selection changes still apply in memory. When storage is unavailable, the app works in memory and says so.
- **Multiple tabs.** A `storage` event listener adopts workspace data saved by another tab, keeps this tab's selection and drafts, and so avoids overwriting the other tab's changes on the next write. Simultaneous writes remain last-write-wins.

UI preferences (panel sizes, collapsed panels, theme) are stored under separate keys and are best-effort.

## Data flow of a compile

1. Compile button or Ctrl/⌘+Enter → `compileActive()`.
2. Source is read from the editor; the UI shows "Compiling" for one frame.
3. `compile(source)` runs the six stages synchronously (milliseconds for typical contracts; a 300-endpoint contract compiles well under the 5 s test budget). A Web Worker was not added because measured compile times do not justify it.
4. The result is stored under the file id and appended to history; the bottom panel, artifact viewer, sidebar and playground re-render from it.
5. Diagnostics with locations are clickable. `revealLocation()` uses the editor bridge registered by the mounted editor to select the range.

## Editor

Monaco is loaded through `@monaco-editor/react`, client-only via `next/dynamic` with `ssr: false`. Its AMD bundle is copied from `node_modules/monaco-editor/min/vs` to `public/monaco/vs` by `scripts/copy-monaco.mjs` (postinstall, predev, prebuild). The editor is therefore served from the app's own origin and makes no CDN request. The APIForge language is a Monarch tokenizer, generated from the compiler's keyword table, plus bracket, comment and auto-closing rules and keyword completion. Two themes follow the design tokens.

`cacheComponents` is deliberately not enabled in `next.config.ts`. With it, Next.js keeps visited routes inside React `<Activity>`, which cleans up and re-runs effects on the same component instance. `@monaco-editor/react` then calls `setModel` on a disposed editor, and the page crashes when the user navigates back. See audit finding F12.

## Storage format

```ts
{ version: 1, projects: Project[], activeProjectId, activeFileId }
Project = { id, name, createdAt, updatedAt, files: ContractFile[] }
ContractFile = { id, name, content, createdAt, updatedAt }
```

Limits: 100 projects, 200 files per project, 524,288 characters per file, names of 1–64 characters (`[A-Za-z0-9][A-Za-z0-9 ._()-]*`).

Exported project files (`*.apiforge.json`) contain `{ format: "apiforge-project", version: 1, project: { name, files: [{ name, content }] } }`. Import treats the file as untrusted. It enforces a 4 MB size limit, strict schema validation (unknown keys rejected), name rules and unique file names. Ids are always regenerated.

## Security decisions

- DSL text is parsed as data. Nothing in the app calls `eval` or `new Function` on user input. Ajv generates validator code from APIForge-generated schemas (see COMPILER_PIPELINE.md).
- Generated code is displayed and downloaded, never executed.
- No `dangerouslySetInnerHTML` with user content. The only use is the constant theme bootstrap script in `app/layout.tsx`. All user text is rendered as React text nodes or Monaco models.
- Downloads use Blob URLs with a sanitised file name; JSON artifacts are re-parsed before download.
- `__proto__` is rejected as an identifier so it cannot alter object prototypes in generated schemas.
- No network requests besides the app's own assets. The E2E suite asserts that no external request is made when the workspace loads.
- Fonts are self-hosted by `next/font`.

## Deployment

The app builds to static pages (`next build`). It needs no server-side execution, environment variables or database, so it deploys to Vercel with default settings. Vercel runs `npm install` (postinstall copies Monaco) and `npm run build` (prebuild copies Monaco if missing).
