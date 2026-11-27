# Compiler Pipeline

APIForge compiles a contract in six stages. Each stage is a plain TypeScript module under `src/compiler/` with no React or DOM dependency, and each consumes only the output of the stage before it.

```text
source text
   │  tokenize()            src/compiler/lexer/lexer.ts
   ▼
Token[] (+ comments)
   │  parse()               src/compiler/parser/parser.ts
   ▼
ProgramNode (AST)
   │  analyze()             src/compiler/semantic/analyzer.ts
   ▼
SymbolTable + semantic diagnostics
   │  buildIR()             src/compiler/ir/builder.ts      (only if no errors so far)
   ▼
IRDocument
   │  generate*()           src/compiler/generators/*.ts
   ▼
OpenAPI 3.1 · JSON Schema 2020-12 · TypeScript · Ajv validators · test scenarios
   │  validateOpenApi() / validateJsonSchemaBundle()   src/compiler/validation/artifacts.ts
   ▼
CompilationResult           src/compiler/pipeline/compile.ts
```

`compile(source)` in `src/compiler/pipeline/compile.ts` drives the stages and returns a `CompilationResult` containing the exact source compiled, its hash, every intermediate product, the artifacts, the diagnostics and a per-stage report. It never throws: unexpected internal failures become a `GEN001` diagnostic.

## 1. Lexical analysis

`Lexer` walks the source one character at a time, tracking a 0-based offset and a 1-based line and column. It recognises keywords, identifiers, strings (with escapes), integers, decimals, the punctuation `{ } [ ] ,` and `//` comments. LF, CRLF and a lone CR each end a line, the same rule Monaco uses, so editor positions and diagnostic positions agree.

Each token carries `type`, `lexeme` (exact source text), `line`, `column`, `start`, `end`, `endLine`, `endColumn` and a decoded `value` for literals. Invalid input produces a `LEX` diagnostic and scanning continues, so the parser still receives a token stream ending with `EOF`.

## 2. Syntax analysis

`Parser` is a recursive-descent parser with one method per EBNF rule (`docs/DSL_SPECIFICATION.md` §3). It builds the AST defined in `src/compiler/ast/nodes.ts`. Every node has a `location` with start and end positions.

Errors are collected as diagnostics rather than thrown to the caller. After an error the parser synchronises at the next statement keyword, `}` or top-level declaration. A block that reaches end of file or a new declaration without `}` gets `PAR002` at its opening brace. Type nesting deeper than 32 levels stops the parse with `PAR007` to protect the call stack.

The parser runs even when the lexer reported errors, because invalid characters are simply absent from the token stream. This lets one compile show both lexical and syntax problems. Statement-order violations (`PAR004`) are reported, but the statement is still added to the AST.

## 3. Semantic analysis

`SemanticAnalyzer` runs only when lexing and parsing produced no errors. It:

1. declares all models first, so references resolve in any order;
2. checks model bodies, model reference cycles (`SEM014`) and schema depth through references (`SEM025`);
3. checks each endpoint: method, path syntax, path/parameter agreement, duplicate operations, parameters, request fields and responses;
4. checks names against generated schema names and reserved identifiers;
5. builds a `SymbolTable` (endpoints, models, references) shown in the Semantic tab.

Every rule and its diagnostic code is listed in `docs/DSL_SPECIFICATION.md` §7. Warnings never block later stages.

## 4. Intermediate representation

`buildIR()` lowers the validated AST to `IRDocument` (`src/compiler/ir/types.ts`):

- names, methods (lower-case), paths and descriptions;
- parameters with `in`, `required` (path parameters are always required) and a primitive schema;
- request bodies as object schemas;
- responses sorted by status, each with its description (standard reason phrase by default) and optional body;
- schemas as a small tagged union (`string`, `integer`, `number`, `boolean`, `object`, `array`, `ref`) carrying every supported constraint.

The IR contains no source locations and no DSL syntax. It is plain JSON data (a test checks that it round-trips through `JSON.stringify`). For arrays, `MIN_ITEMS`/`MAX_ITEMS` stay on the array and all other constraints move to the element schema, which matches the semantic rules.

## 5. Code generation

Each generator is a pure function of the IR:

| Generator | Module | Output |
|---|---|---|
| OpenAPI 3.1 | `generators/openapi.ts` | document object + YAML/JSON text |
| JSON Schema 2020-12 | `generators/json-schema.ts` | one bundle; every schema under `$defs` |
| TypeScript | `generators/typescript.ts` | interfaces, type aliases, JSDoc for constraints, `operations` table |
| Validators | `generators/validators.ts` | TypeScript module using Ajv against the bundle |
| Test scenarios | `generators/scenarios.ts` | valid and invalid inputs with expected outcome and violation |

`toJsonSchema()` is shared by the OpenAPI and JSON Schema generators, because OpenAPI 3.1 schema objects are JSON Schema 2020-12. `collectNamedSchemas()` (`generators/naming.ts`) defines every schema name once, so all generators agree. Objects are closed (`additionalProperties: false`).

The scenario generator builds a valid example per schema, then walks the schema alongside the example. For every applicable rule it emits one invalid mutation: missing required field, wrong type, non-integer, invalid email, range, length, item-count and enum violations, and unknown property. Each mutation records the JSON pointer and Ajv keyword it should trigger.

## 6. Artifact validation

- The OpenAPI document is validated with Ajv against the official OpenAPI 3.1 JSON Schema (`validation/oas-3.1-schema.json`, id `2021-04-15`). Its `$dynamicRef: "#meta"` is replaced by the static `$defs/schema` reference it resolves to for the default dialect, because Ajv mis-resolves it. Referential checks follow: every `$ref` must resolve, and path templates and path parameters must match.
- The JSON Schema bundle is checked against the 2020-12 meta-schema, and every definition is compiled with Ajv in strict mode.
- The test suite additionally validates generated OpenAPI with `@apidevtools/swagger-parser`, and type-checks generated TypeScript and validators with the TypeScript compiler.

Generated TypeScript is not type-checked in the browser; the artifact viewer says so.

## Stage reporting

`CompilationResult.stages` lists all six stages. A stage is `passed`, `failed` or `skipped`. A stage that could not run because an earlier one failed is always `skipped`, and has no duration. Durations come from `performance.now()` around each stage.

## Runtime validation and scenario execution

`RuntimeValidator` (`validation/runtime.ts`) wraps Ajv 2020 with `ajv-formats`, `strict: true`, `allErrors: true` and `ownProperties: true`. With `ownProperties`, inherited members such as `toString` never count as present properties. The Playground and the Tests tab use it. `runScenarios()` executes generated scenarios. A scenario passes only when the validator's verdict matches, and for invalid scenarios, when the expected keyword is reported at the expected path.

Ajv compiles schemas into JavaScript functions internally (`new Function`). The input to that code generation is the schema APIForge generated, whose user-controlled parts are identifiers, numbers and JSON-escaped strings. No editor text is evaluated as code.

## Live check

While the user types, the editor runs `compile(source, { analyzeOnly: true })` 400 ms after the last keystroke. That runs the lexer, parser and semantic analysis, then shows squiggles. Code generation runs only on an explicit Compile.
