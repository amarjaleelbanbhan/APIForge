# Final Engineering Audit

Audit of the APIForge implementation against the original product specification, followed by bug fixing, verification and release.

## 1. Baseline (before the audit)

Recorded at the point the audit began.

| Item | State |
|---|---|
| Repository | Implementation complete in the working directory; **not yet a Git repository**, so there was no history, branches, remotes or CI workflows |
| Stack | Next.js 16.4.6, React 19.3, TypeScript 5.9, Tailwind 4.3, Monaco 0.58, Ajv 8.20, Vitest 5.1, Playwright 1.65 |
| `npm run lint` | pass |
| `npx tsc --noEmit` | pass |
| `vitest run` | 10 files, 123 tests passed |
| `next build` | pass (7 static routes) |
| `playwright test` | 9 tests passed |
| Missing at baseline | README (still the create-next-app default), `docs/ARCHITECTURE.md`, `docs/COMPILER_PIPELINE.md`, `docs/TESTING.md`; no accessibility scan; no property tests |

Because the repository had no history, the fixes below are included in the release commits for the areas they touch rather than in separate before/after commits. This ledger is the record of each change.

## 2. Findings

Severity: Critical (app unusable or data loss without workaround), High (wrong results or data loss in reachable use), Medium (incorrect behaviour with a workaround or limited reach), Low (minor or cosmetic).

| ID | Location | Problem | Severity | Root cause | Fix | Regression test | Status |
|---|---|---|---|---|---|---|---|
| F1 | `compiler/generators/scenarios.ts` | A valid contract with 7+ nested OBJECT/ARRAY levels failed to compile (`GEN001 Schema nesting too deep for example generation`). Below that depth, invalid scenarios for constraints deeper than 6 levels were silently skipped | High | Arbitrary `MAX_DEPTH = 6` in the example factory (throws) and the mutation walk (returns silently); the language had no documented depth limit | Single limit `MAX_SCHEMA_DEPTH = 32` (`compiler/limits.ts`), checked by semantic analysis including levels reached through models (`SEM025`); generators use a margin above it and never skip silently | `tests/integration/regressions.test.ts` F1 (depth 31 compiles and runs; 32 vs 33 boundary; model chain) | Verified |
| F2 | `compiler/parser/parser.ts` | 5000 nested `ARRAY OF` overflowed the call stack (`GEN001 IR construction failed: Maximum call stack size exceeded`) | Medium | Unbounded recursion in parser, IR and generators | Parser nesting guard reports `PAR007` and stops the parse | regressions F2 | Verified |
| F3 | semantic analysis / generators | A field named `__proto__` disappeared from the generated schema (`properties: {}` with `required: ["__proto__"]`), so validation failed with `GEN002` | Medium | Assigning `obj["__proto__"]` sets the prototype instead of creating a property | `__proto__` is a reserved identifier for every kind of name (`SEM026`) | regressions F3 | Verified |
| F4 | `generators/scenarios.ts` | The "unknown property" scenario failed for contracts that declare a field named `unexpectedField` | Low | Hard-coded extra property name | Picks a name not declared in the object (`unexpectedField2`, …) | regressions F4 | Verified |
| F5 | `compiler/lexer/lexer.ts` | A lone CR was not counted as a line break, so diagnostic lines differed from the editor's | Low | Only `\n` advanced the line counter | LF, CRLF and lone CR each end a line; strings and comments end at CR | regressions F5; property test checks line/column against `/\r\n|\r|\n/` | Verified |
| F6 | semantic analysis | A body on a `HEAD` response produced no warning | Low | Missing rule | `SEM106` warning | regressions F6 | Verified |
| F7 | `lib/storage`, `WorkspaceProvider` | Saving a file over 524,288 characters (or exceeding the 100-project / 200-file limits) was reported as saved. The next reload rejected the stored data and **replaced the whole workspace with the samples** (the old data was only kept under a backup key). A quota error also applied the change in memory and showed it as saved | High | Limits were enforced only when reading; `commit()` applied changes before attempting to persist | `saveWorkspace()` validates with the same schema before writing and returns `invalid` with a message naming the file or project; `commit()` persists first and applies only on success. Selection changes are best-effort, so switching files still works with full storage | `tests/ui/storage.test.ts` (F7), `tests/ui/provider.test.tsx` (oversized save, quota) | Verified |
| F8 | `validation/runtime.ts`, generated `*.validators.ts` | A valid payload that omits an optional field named `toString`, `constructor`, … was rejected (`/toString must be integer`) | Medium | Ajv reads properties with `data.prop !== undefined`, which finds members inherited from `Object.prototype` | `ownProperties: true` for every Ajv instance, including the generated validator module | regressions F3 (prototype names); 60-contract property test | Verified |
| F9 | `WorkspaceProvider` | With two tabs open, any write in one tab overwrote files created in the other | Medium | Each tab wrote its whole in-memory snapshot | `storage` event listener adopts the other tab's saved data, keeping local selection and drafts | provider test F9; E2E "a second tab's changes are not overwritten" | Verified |
| F10 | `components/artifacts/artifacts-view.tsx` | On the Artifacts page, clicking another sidebar artifact link changed the URL but not the visible tab | Low | Tab state initialised from the URL once | State follows `?artifact=` changes; the viewer is keyed by the requested format | E2E "sidebar artifact links switch the artifact page tab" | Verified |
| F11 | `components/layout/sidebar.tsx`, `ui/dialog.tsx` | Duplicate DOM ids (labels pointed at the wrong control) while the mobile drawer was open; static dialog title ids | Low | Hard-coded ids in a component rendered twice | `useId()` for all ids | E2E mobile test runs axe with the drawer open (`duplicate-id*` rules) | Verified |
| F12 | `next.config.ts` | **Navigating back to a page with an editor crashed the app** ("This page couldn't load"; `InstantiationService has been disposed`) | Critical | `cacheComponents` (scaffold default) keeps visited routes in React `<Activity>`, which cleans up and re-runs effects on the same component; `@monaco-editor/react` then calls `setModel` on the editor it disposed | Removed `cacheComponents`/`partialPrefetching` (the app has no server data to cache); routes unmount normally | E2E "navigating between all pages and back never crashes the editors" | Verified |
| F13 | `layout/theme-toggle.tsx` | Visible label "Light theme" but accessible name "Switch to dark theme" (WCAG 2.5.3, axe *serious*) | Medium | `aria-label` replaced the visible text | Accessible name starts with the visible text | component test; axe E2E | Verified |
| F14 | pipeline, semantic, history, OpenAPI preview, scenario list | Scrollable regions could not be reached by keyboard (axe *serious*) | Medium | Scroll containers without focusable content | `tabIndex={0}` and an accessible name on those regions | axe E2E (light and dark) | Verified |
| F15 | `ui/tabs.tsx` and users | `aria-controls` pointed at ids that did not exist (axe *critical*) | Medium | Generated panel ids were never rendered | Tabs reference one real panel and only while it is rendered | axe E2E | Verified |
| F16 | design tokens, documentation | Accent, success and error text was below 4.5:1 on the app and secondary backgrounds in the light theme (accent 4.05:1 on `#F3F2EE`); documentation links were distinguishable only by colour (axe *serious*) | Medium | Fill colours were also used for text | `*-ink` text tokens (light: `#9C4A2F`, `#236B4B`, `#A83838`, `#7D5A1C`, all ≥ 5.0:1 on every surface; dark: unchanged), links underlined, Monaco comment and line-number colours darkened to ≥ 4.5:1 | axe E2E | Verified |
| F17 | `compiler/token-inspector.tsx` | Rows could only be activated with a mouse; row numbering used `indexOf` (quadratic in token count) | Low | Click handler on `<tr>` only | A "go to line" button per row; index computed once | component test | Verified |
| F18 | workspace toolbar | When browser storage was unavailable the toolbar said "Saved" | Low | Status ignored storage state | Shows "In memory only — not persisted" (the global banner already explained why) | provider test covers the memory-only state; label verified by code review only | Verified (no UI-level test) |
| F19 | `package.json` | Unused `@testing-library/user-event`; extraneous packages in `node_modules` | Low | Installed but never used | Removed; `npm prune` | `npm ls` clean | Verified |
| F20 | docs | README was the create-next-app default; architecture, pipeline and testing documents were missing | Medium | Not written during implementation | Written; DSL spec updated for every change above; a test keeps the grammar and diagnostic list in sync with the code | `tests/integration/docs.test.ts` | Verified |

### Investigated, not defects

| ID | Suspicion | Outcome |
|---|---|---|
| N1 | A remounted Monaco editor could show a stale cached model, so the Playground would validate text the user cannot see | Not reproducible once F12 was fixed: `@monaco-editor/react` disposes models on unmount. The speculative change was reverted; the E2E test stays as a guard |
| N2 | Dark theme appeared light in two screenshots | Computed styles and pixel sampling of the saved screenshots show the dark tokens applied. It was an image-viewer artefact |
| N3 | Ajv uses `new Function` | Ajv generates code from the schemas APIForge generates. User-controlled parts are identifiers, numbers and JSON-escaped strings; no editor text is evaluated. Accepted and documented |
| N4 | `requestBody.required: true` even when every field is optional | Intended (a body is expected, possibly `{}`); now documented in the specification |
| N5 | Static-analysis sweep (`TODO`, `FIXME`, placeholder, mock, `any`, `eval`, `new Function`, `innerHTML`, empty catches, network calls) | No markers or `any`; the only `dangerouslySetInnerHTML` is the constant theme bootstrap script; each empty `catch` is a deliberate best-effort path with a defined fallback; no network calls |
| N6 | `npm audit` | 0 vulnerabilities |

Totals: **20 confirmed findings**: 1 Critical, 2 High, 9 Medium, 8 Low. All verified fixed.

## 3. Specification compliance

| Area | Status | Evidence |
|---|---|---|
| Lexer → tokens → parser → AST → semantic → IR → generators | Verified: each stage consumes only its predecessor's output | `tests/integration/pipeline.test.ts` "stage hand-off" |
| No simulated stages or hard-coded output | Verified: outputs follow source edits; skipped stages are never shown as complete | pipeline tests, component test, E2E pipeline assertions |
| DSL features (API, versions, endpoints, methods, paths, path/query params, request/response fields, primitives, required/optional, email, range, lengths, enums, status codes, nested objects, arrays, models, comments) | Verified through parser, semantic, IR, generators and tests | unit suites + property tests |
| EBNF matches implementation | Verified: one grammar string is shown in the app and embedded in the spec (tested); the parser has one method per rule | `docs.test.ts` |
| Diagnostics: codes, severity, location, range, explanation, suggestion | Verified | parser/semantic tests; E2E checks message and line/column and that clicking moves the cursor |
| OpenAPI 3.1 | Verified with two independent validators (official schema via Ajv; swagger-parser) on samples and 60 random contracts | generator and property tests |
| JSON Schema 2020-12 | Verified against the meta-schema; Ajv strict compile; constraint count preserved | property test |
| TypeScript | Verified: compiled with `tsc --strict`, and compiled together with validators against real Ajv typings | generator and pipeline tests |
| Runtime validation | Verified | runtime tests, Playground E2E |
| Test scenarios | Verified: every scenario executes with the expected verdict and violation path | pipeline and property tests; E2E "Run scenarios" |
| Workspace, inspectors, artifacts, playground, projects, import/export, downloads, theme, responsive layouts | Verified in Chromium | E2E suites (desktop 1440, tablet 820, phones 390 and 320) |
| Accessibility | No serious or critical axe violations on all pages and workspace tabs in both themes (Monaco internals excluded) | `tests/e2e/audit.spec.ts` |
| Security | No eval of user input; imports validated; no unsafe HTML; no network calls; no secrets | N3, N5, N6; import tests; E2E external-request check |
| Vercel readiness | `next build` produces static routes; no env vars or server code | build output |

## 4. Release verification

Final results on the released tree are recorded in `docs/TESTING.md` and in the release report. A fresh clone was installed with `npm ci` and built with `npm run build` to confirm the README instructions.

## 5. Remaining limitations

- Browsers: Chromium only in automated tests.
- Multi-tab editing is last-write-wins for simultaneous writes.
- Compilation results are per tab and are not persisted.
- `cacheComponents` must stay disabled until the editor integration supports `<Activity>`. The Next.js docs say it will be on by default in the next major release, so an upgrade will need that work.
- Language limitations are listed in `docs/DSL_SPECIFICATION.md` §9.
