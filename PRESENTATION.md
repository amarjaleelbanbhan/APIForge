# APIForge — Class Presentation Guide

All four team members should read this whole file. Each member presents one part (section 4) and should be able to answer any question in section 7.

| Part | Presenter | Topic | Time |
|---|---|---|---|
| 1 | Member 1: _name_ | Problem, solution, the APIForge language | 2–3 min |
| 2 | Member 2: _name_ | Front end: lexer, parser, AST, grammar | 3 min |
| 3 | Member 3: _name_ | Semantic analysis, IR, code generation | 3 min |
| 4 | Member 4: _name_ | Live demo, testing, results | 4–5 min |

---

## 1. Project summary

**APIForge is an API contract compiler that runs in the browser.**

- We designed our own small language (a DSL) for describing HTTP APIs: endpoints, methods, paths, parameters, fields, types, constraints and responses.
- The compiler translates that language into five standard outputs:
  - **OpenAPI 3.1** (the industry-standard API description),
  - **JSON Schema 2020-12** (data validation rules),
  - **TypeScript** types,
  - **Ajv runtime validators**,
  - **automatic test cases**.
- It is a real compiler with six stages: **Lexer → Parser → AST → Semantic analysis → Intermediate Representation → Code generation**, plus validation of the generated output.
- The web app gives an editor with syntax highlighting, error messages with exact line and column, inspectors for tokens / AST / IR, an artifact viewer, a test runner and a JSON validation playground.
- Everything runs locally in the browser. There is no server, no account and no AI.
- **Tech:** Next.js, React, TypeScript, Monaco editor (the editor used by VS Code), Ajv, Vitest, Playwright.

**Problem we solve.** Frontend and backend developers often disagree about an API. One side sends `age` as a string, the other expects a number; a field is required on one side and optional on the other. With APIForge both sides write **one contract**, and every artifact is generated from it, so they cannot drift apart.

**30-second pitch.** "We built a compiler for API contracts. You write a short, readable description of your API in our own language. Our compiler checks it like a programming-language compiler, reports mistakes with exact positions, and generates OpenAPI, JSON Schema, TypeScript types, validators and test cases from that single source. Frontend and backend teams then share one contract and stop guessing."

---

## 2. Key numbers (memorise these)

| Item | Value |
|---|---|
| Compiler stages | 6 (lexer, parser, semantic, IR, generation, validation) |
| Keywords in our language | 28 |
| Diagnostic codes | 45 (4 lexical, 7 syntax, 26 semantic errors + 6 semantic warnings, 2 generation) |
| Generated artifacts | 6 files: OpenAPI YAML + JSON, JSON Schema, TypeScript, validators, test scenarios |
| Automated tests | 151 unit/integration tests + 19 browser (end-to-end) tests, all passing |
| Random-contract property tests | 60 generated contracts, all compiled and validated |
| Bugs found and fixed in the final audit | 20 |
| Demo contract below | 145 tokens, 82 generated test scenarios, 82/82 pass |

---

## 3. The language in one minute

```apiforge
API University VERSION "1.0.0"

ENDPOINT CreateStudent {
    METHOD POST
    PATH "/students"

    FIELD name STRING REQUIRED
    FIELD email STRING EMAIL REQUIRED
    FIELD age INTEGER RANGE 16 TO 60

    RESPONSE 201
}
```

- **Declarations:** `API`, `MODEL` (reusable object), `ENDPOINT`.
- **Inside an endpoint, in this order:** `METHOD`, `PATH`, `DESCRIPTION`, `PARAM` (path parameter) / `QUERY` (query parameter), `FIELD` (request body), `RESPONSE`.
- **Types:** `STRING`, `INTEGER`, `NUMBER`, `BOOLEAN`, `OBJECT { ... }`, `ARRAY OF T`, or a model name.
- **Constraints:** `REQUIRED`, `OPTIONAL`, `EMAIL`, `RANGE a TO b`, `MIN_LENGTH`, `MAX_LENGTH`, `MIN_ITEMS`, `MAX_ITEMS`, `ENUM [...]`, `DESCRIPTION "..."`.
- **Comments:** `// ...`
- Full grammar (EBNF): `docs/DSL_SPECIFICATION.md`.

---

## 4. Speaker notes

### Part 1 — Problem and solution (Member 1)

- Open with the problem: frontend and backend teams make different assumptions about the same API.
- Show the small contract above: "This is our language. It reads almost like English."
- Explain the idea: **one source of truth, many generated outputs.**
- Say that this is a Compiler Construction project: the core is a real multi-stage compiler, and the website is how users interact with it.
- Hand over: "Member 2 will show how the compiler reads this text."

### Part 2 — Front end: lexer, parser, AST (Member 2)

- **Lexer (lexical analysis):**
  - Reads the source **one character at a time** and groups characters into **tokens**: keywords, identifiers, strings, numbers, `{ } [ ] ,`.
  - Every token stores its type, its exact text, line, column and character offsets.
  - Invalid characters (e.g. `@`) produce error **LEX001** and the lexer keeps going.
- **Parser (syntax analysis):**
  - A hand-written **recursive-descent parser**, with one function per grammar rule (`parseEndpoint`, `parseField`, `parseType`, …).
  - It needs only one token of lookahead.
  - It builds the **AST** (Abstract Syntax Tree), a tree of nodes such as `Program → Endpoint → Field → Type / Constraints`, each with its source location.
  - **Error recovery:** after a syntax error it skips to the next statement, so one mistake does not hide the others. A missing `}` is reported at the opening brace (**PAR002**).
  - Not written with regular expressions.
- **Grammar:** written in EBNF; the same text appears in the app's Documentation page and in the spec, and a test checks they stay identical.
- In the app: **Tokens** tab = lexer output, **AST** tab = parser output.

### Part 3 — Semantic analysis, IR, code generation (Member 3)

- **Semantic analysis** catches programs that are grammatically correct but logically wrong. Examples:
  - `RANGE 80 TO 16` (minimum greater than maximum) → **SEM004**
  - `EMAIL` on an `INTEGER` field → **SEM003**
  - `PATH "/books/{bookId}"` without `PARAM bookId` → **SEM002**
  - duplicate endpoint or field names → **SEM001 / SEM005**
  - invalid HTTP method or status code → **SEM007 / SEM008**
  - undefined type, recursive models → **SEM012 / SEM014**
  - It builds a **symbol table** (endpoints, models, references) — the **Semantic** tab.
  - Errors include an explanation and, when possible, a suggested fix (`get` → "METHOD GET").
- **Intermediate Representation (IR):**
  - A clean, normalised data structure without any DSL syntax.
  - Built only if there are **no errors**.
  - **All generators read only the IR**, never the source text. Adding a new output format means writing one new generator.
  - In the app: the **IR** tab.
- **Code generation:** five generators produce OpenAPI 3.1, JSON Schema, TypeScript, Ajv validators and test scenarios.
- **We validate our own output:**
  - OpenAPI is checked against the **official OpenAPI 3.1 schema**;
  - JSON Schema is checked against the 2020-12 meta-schema;
  - in tests, generated TypeScript is compiled with the real TypeScript compiler.

### Part 4 — Live demo, testing, results (Member 4)

- Run the demo script in section 5.
- **Testing:**
  - 151 unit/integration tests cover every compiler stage.
  - 60 randomly generated contracts must all compile and validate (property-based testing).
  - Random broken input must never crash the compiler.
  - 19 Playwright browser tests click through the real app, including accessibility scans.
- **Final audit:** we found and fixed 20 bugs. For example, very deeply nested types made compilation fail with an internal error, and a field named `toString` confused the validator. Each one has a regression test.
- **Close:** "One contract, six artifacts, every stage verifiable. Thank you — questions?"

---

## 5. Demo script

### Before class (checklist)

- [ ] `npm install` and `npm run build` done on the demo laptop.
- [ ] Start with `npm start` (or `npm run dev`) and open `http://localhost:3000`.
- [ ] Browser zoom at 125–150% so the class can read the code.
- [ ] Create a new contract file named `library.apif` (sidebar → **+**) and paste the demo contract below. Press **Ctrl+S**.
- [ ] Keep this file open on a second screen or phone.
- [ ] Backup: screenshots in `docs/screenshots/` in case the laptop fails.

### Demo contract (compiles with 0 errors and 0 warnings)

```apiforge
// Library API used in the class demo
API Library VERSION "1.0.0" DESCRIPTION "Books and members of a small library"

MODEL Book {
    FIELD id STRING REQUIRED
    FIELD title STRING REQUIRED MIN_LENGTH 1 MAX_LENGTH 200
    FIELD year INTEGER RANGE 1450 TO 2100
    FIELD genre STRING ENUM ["fiction", "science", "history"]
}

ENDPOINT ListBooks {
    METHOD GET
    PATH "/books"
    QUERY page INTEGER RANGE 1 TO 500

    RESPONSE 200 ARRAY {
        FIELD book Book REQUIRED
    }
}

ENDPOINT AddBook {
    METHOD POST
    PATH "/books"

    FIELD title STRING REQUIRED MIN_LENGTH 1 MAX_LENGTH 200
    FIELD year INTEGER RANGE 1450 TO 2100
    FIELD genre STRING ENUM ["fiction", "science", "history"]
    FIELD authorEmail STRING EMAIL REQUIRED
    FIELD tags ARRAY OF STRING MAX_ITEMS 5

    RESPONSE 201 {
        FIELD book Book REQUIRED
    }
    RESPONSE 422 DESCRIPTION "Validation failed"
}

ENDPOINT GetBook {
    METHOD GET
    PATH "/books/{bookId}"
    PARAM bookId STRING REQUIRED

    RESPONSE 200 {
        FIELD book Book REQUIRED
    }
    RESPONSE 404
}
```

### Steps (about 4 minutes)

| # | Do this | Say this | You should see |
|---|---|---|---|
| 1 | Show `library.apif` in the editor | "This is our language. Keywords, strings and numbers are highlighted by our own Monaco language definition." | Coloured code |
| 2 | Click **Compile** (or Ctrl+Enter) | "The source now goes through all six stages." | Bottom panel: **Compiled**, 0 errors, 0 warnings |
| 3 | Bottom panel → **Pipeline** tab | "Each stage reports its real status and measured time." | 6 stages **Complete** |
| 4 | **Tokens** tab, filter type `KEYWORD` | "This is the lexer's output: every token with its line and column." | 145 tokens in total |
| 5 | **AST** tab, expand `endpoints` → `1` | "This is the parser's tree. 'go to source' jumps to the code." | Endpoint `AddBook` node |
| 6 | **IR** tab, choose `POST /books — AddBook` | "Semantic analysis passed, so the IR was built. Generators read only this." | Normalised schema with `minimum: 1450` etc. |
| 7 | Right panel: **OpenAPI** → **JSON Schema** → **TypeScript** | "Three standard outputs generated from the same IR. OpenAPI is validated against the official 3.1 schema." | Green "Valid (Ajv 2020 + OpenAPI 3.1 schema…)"; `export interface AddBookRequest` with `year?: number` (optional) and `authorEmail: string` (required) |
| 8 | **Tests** tab → **Run 82 scenarios** | "Test cases are generated automatically — missing fields, wrong types, bad emails, out-of-range values — and executed." | `Executed: 82/82 passed` |
| 9 | **Semantic error:** in `AddBook`, change `RANGE 1450 TO 2100` to `RANGE 2100 TO 1450`, then Compile | "This is valid grammar but wrong logic, so the semantic analyser catches it." | **SEM004** "Invalid constraint: RANGE 2100 TO 1450", Ln 26, Col 24, suggestion `RANGE 1450 TO 2100`. Pipeline: IR and generation **Skipped** |
| 10 | Click the error in **Problems** | "Errors are clickable." | Cursor jumps to line 26 |
| 11 | Undo (Ctrl+Z). **Syntax error:** delete the `}` that closes `AddBook` (after the `RESPONSE 422` line), Compile | "Now a syntax error. The parser recovers and reports where the block started." | **PAR002** "Missing closing '}' for endpoint 'AddBook'", Ln 21, Col 18 |
| 12 | Undo. **Suggestion:** change `METHOD POST` to `METHOD post`, Compile | "Our errors suggest fixes." | **SEM007** "Invalid HTTP method 'post'", suggestion `METHOD POST` |
| 13 | Undo, Compile again | "Fixed — everything compiles." | **Compiled** |
| 14 | Edit any character without compiling | "Outputs are marked outdated until you recompile, so you never see stale results." | **Outdated** label; undo and Compile again |
| 15 | Sidebar → **Playground** → `POST /books AddBook` → **Validate** | "The playground checks JSON against the generated schema, locally. No server is called." | **Valid.** |
| 16 | Replace the input with the invalid JSON below → **Validate** | "Every rule from the contract is enforced." | 5 problems (listed below) |
| 17 | Back in the workspace, click the **download** icon on JSON Schema | "Artifacts can be downloaded and used in real projects." | `library.schema.json` downloads |
| 18 | Click the theme button (bottom of sidebar) | "Light and dark themes; the choice is remembered." | Dark theme |

Invalid JSON for step 16 (type it on one line to avoid editor auto-closing):

```json
{"title": "", "year": 3000, "genre": "poetry", "authorEmail": "not-an-email", "tags": ["a"], "price": 10}
```

Expected problems:

- `/ unknown property 'price' is not allowed`
- `/title must NOT have fewer than 1 characters`
- `/year must be <= 2100`
- `/genre must be one of ["fiction","science","history"]`
- `/authorEmail must match format "email"`

Optional extra errors, if time allows:

- Change `PARAM bookId` to `PARAM id` → **SEM002** (`{bookId}` not declared) and **SEM010** (`id` not in path).
- Change `authorEmail STRING EMAIL` to `authorEmail INTEGER EMAIL` → **SEM003** "Constraint EMAIL cannot be applied to INTEGER".
- Add `@` at the end of a line → **LEX001** "Invalid character '@'". The lexer stage fails and the parser still runs.
- Open the sample `broken.apif` → 11 errors and 2 warnings at once.

### If something goes wrong

- Editor not loading: refresh the page (contracts are saved in the browser).
- Lost the demo contract: copy it again from this file.
- Laptop fails: show `docs/screenshots/` and walk through the same steps verbally.

---

## 6. How each stage maps to the code (for technical questions)

| Stage | File | Output |
|---|---|---|
| Lexer | `src/compiler/lexer/lexer.ts` | `Token[]` |
| Parser | `src/compiler/parser/parser.ts` | AST (`src/compiler/ast/nodes.ts`) |
| Semantic | `src/compiler/semantic/analyzer.ts` | diagnostics + symbol table |
| IR | `src/compiler/ir/builder.ts` | `IRDocument` |
| Generators | `src/compiler/generators/*.ts` | OpenAPI, JSON Schema, TypeScript, validators, scenarios |
| Output validation | `src/compiler/validation/*.ts` | pass/fail per artifact |
| Driver | `src/compiler/pipeline/compile.ts` | `CompilationResult` |

The compiler has no React or browser dependency, so it can be tested on its own in Node.

---

## 7. Possible questions and short answers

**Compiler theory**

- **Why is this a compiler and not just a converter?** It has the classic phases: lexical analysis, syntax analysis into an AST, semantic analysis with a symbol table, an intermediate representation, and code generation for several targets.
- **What does the lexer do?** It turns characters into tokens and records their positions. It is a hand-written scanner (equivalent to a finite automaton) that runs in one pass, O(n).
- **Which parsing technique did you use, and why?** Recursive descent (top-down). The grammar is LL(1) — one token of lookahead is enough — so it is simple, fast and gives precise error messages.
- **What is the AST?** A tree that represents the program's structure without punctuation. Each node keeps its source location for error messages.
- **Syntax error vs semantic error?** Syntax: the text does not follow the grammar (a missing `}`). Semantic: the grammar is fine but the meaning is wrong (`RANGE 80 TO 16`).
- **What is in your symbol table?** Endpoints, models, parameters and the model reference graph. It is used for duplicate checks, resolving model names and detecting recursive models (a depth-first search finds cycles).
- **Why an IR? Why not generate directly from the AST?** The IR is normalised and validated. Five generators share it, so none of them re-interprets the DSL. A new output format is one new generator.
- **How does error recovery work?** After an error the parser skips tokens until the next statement keyword or `}` (panic-mode recovery), so several errors are reported in one compile.
- **Do later stages run if an earlier stage fails?** No. They are shown as "Skipped", never as successful. Warnings do not block.
- **Where is the grammar?** EBNF in `docs/DSL_SPECIFICATION.md` and on the in-app Documentation page.

**Design and implementation**

- **Why your own language instead of writing OpenAPI directly?** OpenAPI is long and error-prone YAML. Our language is short, and one contract produces six artifacts.
- **Did you use parser generators or regex?** No. The lexer and parser are written by hand. (Regex is used only for small checks such as path segment characters.)
- **How do you know the generated OpenAPI is correct?** It is validated against the official OpenAPI 3.1 JSON Schema in the app, and with the independent swagger-parser library in our tests.
- **How is TypeScript output checked?** Our tests compile it with the TypeScript compiler in strict mode.
- **What are the generated test scenarios?** For every request and response the generator creates a valid example and many invalid ones (missing required field, wrong type, bad email, out of range, too long, invalid enum, unknown property). The Tests tab runs them.
- **How does the playground validate?** It uses Ajv (a standard JSON Schema validator) with the generated schema, entirely in the browser.
- **Does the app call a real API?** No. It is a contract-testing environment; nothing is sent over the network.
- **Where are projects stored?** In the browser's localStorage. Data is validated before saving and on import. Projects can be exported and imported as JSON.
- **Why Monaco?** It is the editor inside VS Code. We added our own language definition for syntax highlighting, and it shows our compiler errors as squiggles.

**Testing and quality**

- **How did you test it?**
  - 151 unit and integration tests, one group per compiler stage;
  - 60 random valid contracts that must compile and validate;
  - random broken input that must never crash;
  - 19 Playwright browser tests, including accessibility scans.
- **What bugs did you find?** 20 in the final audit. Examples: deep nesting made compilation fail; an oversized file could wipe the saved workspace on reload; navigating back to the editor page crashed. All are fixed and have regression tests.
- **What happens with very large input?** A 300-endpoint contract compiles well under our 5-second test limit. Nesting is limited to 32 levels, with a clear error beyond that.

**Security and limits**

- **Is user code executed?** No. The DSL is parsed as data. We never use `eval` on user input, and generated code is only shown or downloaded, never run.
- **Do you use AI?** No. It is a deterministic compiler: the same input always gives the same output.
- **What is not supported?** HTTP headers, authentication schemes, nullable values, unions, string patterns, and recursive models.
- **Future work?** More output targets (client SDKs), more constraint types, and a server for team sharing.

---

## 8. Glossary

- **DSL:** domain-specific language — a small language for one job (here, API contracts).
- **Token:** smallest meaningful unit, such as a keyword, name, number or `{`.
- **AST:** abstract syntax tree — the program's structure as a tree.
- **Semantic analysis:** checking meaning (types, names, rules) after parsing.
- **Symbol table:** the compiler's record of declared names.
- **IR:** intermediate representation — a clean internal form between analysis and code generation.
- **OpenAPI:** the standard format for describing HTTP APIs.
- **JSON Schema:** the standard format for describing and validating JSON data.
- **Ajv:** a widely used JSON Schema validator for JavaScript.
- **Recursive descent:** a top-down parser built from one function per grammar rule.
