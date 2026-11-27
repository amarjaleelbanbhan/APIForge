import type { ProgramNode } from "../ast/nodes";
import { makeDiagnostic, sortDiagnostics, type Diagnostic } from "../diagnostics";
import { generateJsonSchema, type JsonSchemaBundle } from "../generators/json-schema";
import { generateOpenApi, openApiToYaml, type OpenApiDocument } from "../generators/openapi";
import { apiSlug } from "../generators/naming";
import { generateScenarios, type ScenarioSuite } from "../generators/scenarios";
import { generateTypeScript } from "../generators/typescript";
import { generateValidators } from "../generators/validators";
import { buildIR } from "../ir/builder";
import type { IRDocument } from "../ir/types";
import { tokenize } from "../lexer/lexer";
import type { Comment, Token } from "../lexer/tokens";
import { parse } from "../parser/parser";
import { analyze, type SymbolTable } from "../semantic/analyzer";
import { validateJsonSchemaBundle, validateOpenApi, type ArtifactCheck } from "../validation/artifacts";

export type StageId = "lexer" | "parser" | "semantic" | "ir" | "generate" | "validate";
export type StageStatus = "passed" | "failed" | "skipped";

export interface StageReport {
  id: StageId;
  label: string;
  status: StageStatus;
  /** Measured wall-clock time; absent when the stage was skipped. */
  durationMs?: number;
  errorCount: number;
  warningCount: number;
  /** Why the stage was skipped or failed, in one line. */
  note?: string;
}

export const STAGE_LABELS: Record<StageId, string> = {
  lexer: "Lexical analysis",
  parser: "Syntax analysis (AST)",
  semantic: "Semantic analysis",
  ir: "Intermediate representation",
  generate: "Code generation",
  validate: "Artifact validation",
};

export interface Artifact {
  id: ArtifactId;
  label: string;
  fileName: string;
  language: "json" | "yaml" | "typescript";
  mimeType: string;
  content: string;
  check: ArtifactCheck;
}

export type ArtifactId = "openapi-yaml" | "openapi-json" | "json-schema" | "typescript" | "validators" | "scenarios";

export interface Artifacts {
  openapi: OpenApiDocument;
  jsonSchema: JsonSchemaBundle;
  scenarios: ScenarioSuite;
  files: Artifact[];
}

export interface CompilationResult {
  /** The exact source text that was compiled. */
  source: string;
  sourceHash: string;
  compiledAt: number;
  success: boolean;
  stages: StageReport[];
  diagnostics: Diagnostic[];
  tokens: Token[];
  comments: Comment[];
  ast?: ProgramNode;
  symbols?: SymbolTable;
  ir?: IRDocument;
  artifacts?: Artifacts;
  totalMs: number;
}

/** FNV-1a 32-bit hash; identifies the source version an output came from. */
export function hashSource(source: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) {
    h ^= source.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const now = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

function stage(id: StageId, status: StageStatus, diagnostics: Diagnostic[], durationMs?: number, note?: string): StageReport {
  return {
    id,
    label: STAGE_LABELS[id],
    status,
    durationMs,
    errorCount: diagnostics.filter((d) => d.severity === "error").length,
    warningCount: diagnostics.filter((d) => d.severity === "warning").length,
    note,
  };
}

export interface CompileOptions {
  /** Skip code generation and artifact validation (used for live editor diagnostics). */
  analyzeOnly?: boolean;
}

/**
 * Runs the full pipeline: lexer → parser → semantic analysis → IR → generators → validation.
 *
 * Each stage consumes only the previous stage's output. A stage that cannot run
 * because an earlier stage failed is reported as "skipped" — never as passed.
 * This function does not throw for any input; internal failures become GEN001.
 */
export function compile(source: string, options: CompileOptions = {}): CompilationResult {
  const t0 = now();
  const stages: StageReport[] = [];
  const diagnostics: Diagnostic[] = [];
  const result: CompilationResult = {
    source,
    sourceHash: hashSource(source),
    compiledAt: Date.now(),
    success: false,
    stages,
    diagnostics,
    tokens: [],
    comments: [],
    totalMs: 0,
  };

  const skip = (ids: StageId[], note: string) => {
    for (const id of ids) stages.push(stage(id, "skipped", [], undefined, note));
  };
  const finish = () => {
    result.diagnostics = sortDiagnostics(diagnostics);
    result.totalMs = now() - t0;
    return result;
  };

  try {
    // 1. Lexical analysis
    let t = now();
    const lex = tokenize(source);
    result.tokens = lex.tokens;
    result.comments = lex.comments;
    diagnostics.push(...lex.diagnostics);
    const lexFailed = lex.diagnostics.some((d) => d.severity === "error");
    stages.push(stage("lexer", lexFailed ? "failed" : "passed", lex.diagnostics, now() - t));

    // 2. Syntax analysis. Runs even after lexical errors (invalid characters are
    // dropped from the token stream) so the user sees syntax problems too.
    t = now();
    const parsed = parse(lex.tokens);
    result.ast = parsed.ast;
    diagnostics.push(...parsed.diagnostics);
    const parseFailed = parsed.diagnostics.some((d) => d.severity === "error");
    stages.push(stage("parser", parseFailed ? "failed" : "passed", parsed.diagnostics, now() - t));

    if (lexFailed || parseFailed) {
      skip(options.analyzeOnly ? ["semantic"] : ["semantic", "ir", "generate", "validate"], "Skipped: earlier stage reported errors");
      return finish();
    }

    // 3. Semantic analysis
    t = now();
    const semantic = analyze(parsed.ast);
    result.symbols = semantic.symbols;
    diagnostics.push(...semantic.diagnostics);
    const semFailed = semantic.diagnostics.some((d) => d.severity === "error");
    stages.push(stage("semantic", semFailed ? "failed" : "passed", semantic.diagnostics, now() - t));

    if (options.analyzeOnly) {
      result.success = !semFailed;
      return finish();
    }
    if (semFailed) {
      skip(["ir", "generate", "validate"], "Skipped: semantic analysis reported errors");
      return finish();
    }

    // 4. Intermediate representation
    t = now();
    let ir: IRDocument;
    try {
      ir = buildIR(parsed.ast);
    } catch (e) {
      const d = makeDiagnostic("GEN001", "ir", `IR construction failed: ${e instanceof Error ? e.message : String(e)}`, undefined);
      diagnostics.push(d);
      stages.push(stage("ir", "failed", [d], now() - t));
      skip(["generate", "validate"], "Skipped: IR construction failed");
      return finish();
    }
    result.ir = ir;
    stages.push(stage("ir", "passed", [], now() - t));

    // 5. Code generation — every generator consumes the IR only.
    t = now();
    let openapi: OpenApiDocument;
    let jsonSchema: JsonSchemaBundle;
    let scenarios: ScenarioSuite;
    let ts: string;
    let validators: string;
    let yaml: string;
    try {
      openapi = generateOpenApi(ir);
      yaml = openApiToYaml(openapi);
      jsonSchema = generateJsonSchema(ir);
      ts = generateTypeScript(ir);
      validators = generateValidators(ir);
      scenarios = generateScenarios(ir);
    } catch (e) {
      const d = makeDiagnostic("GEN001", "generator", `Artifact generation failed: ${e instanceof Error ? e.message : String(e)}`, undefined);
      diagnostics.push(d);
      stages.push(stage("generate", "failed", [d], now() - t));
      skip(["validate"], "Skipped: code generation failed");
      return finish();
    }
    stages.push(stage("generate", "passed", [], now() - t));

    // 6. Validate generated artifacts.
    t = now();
    const openapiCheck = validateOpenApi(openapi);
    const schemaCheck = validateJsonSchemaBundle(jsonSchema);
    const validationDiagnostics: Diagnostic[] = [];
    if (openapiCheck.status === "failed") {
      validationDiagnostics.push(
        makeDiagnostic("GEN002", "validation", "Generated OpenAPI document failed validation", undefined, { explanation: openapiCheck.errors.slice(0, 10).join("\n") }),
      );
    }
    if (schemaCheck.status === "failed") {
      validationDiagnostics.push(
        makeDiagnostic("GEN002", "validation", "Generated JSON Schema failed validation", undefined, { explanation: schemaCheck.errors.slice(0, 10).join("\n") }),
      );
    }
    diagnostics.push(...validationDiagnostics);
    stages.push(stage("validate", validationDiagnostics.length ? "failed" : "passed", validationDiagnostics, now() - t));

    const slug = apiSlug(ir);
    const notRun = (why: string): ArtifactCheck => ({ status: "not-run", validator: why, errors: [] });
    const openapiJson = JSON.stringify(openapi, null, 2) + "\n";
    result.artifacts = {
      openapi,
      jsonSchema,
      scenarios,
      files: [
        { id: "openapi-yaml", label: "OpenAPI (YAML)", fileName: `${slug}.openapi.yaml`, language: "yaml", mimeType: "application/yaml", content: yaml, check: openapiCheck },
        { id: "openapi-json", label: "OpenAPI (JSON)", fileName: `${slug}.openapi.json`, language: "json", mimeType: "application/json", content: openapiJson, check: openapiCheck },
        { id: "json-schema", label: "JSON Schema", fileName: `${slug}.schema.json`, language: "json", mimeType: "application/schema+json", content: JSON.stringify(jsonSchema, null, 2) + "\n", check: schemaCheck },
        { id: "typescript", label: "TypeScript", fileName: `${slug}.types.ts`, language: "typescript", mimeType: "text/plain", content: ts, check: notRun("Type-checked by the test suite only; no TypeScript compiler runs in the browser") },
        { id: "validators", label: "Validators", fileName: `${slug}.validators.ts`, language: "typescript", mimeType: "text/plain", content: validators, check: notRun("Not executed by APIForge; the playground runs the equivalent Ajv validation") },
        { id: "scenarios", label: "Test scenarios", fileName: `${slug}.scenarios.json`, language: "json", mimeType: "application/json", content: JSON.stringify(scenarios, null, 2) + "\n", check: notRun("Generated only; run them from the Tests tab") },
      ],
    };
    result.success = validationDiagnostics.length === 0;
    return finish();
  } catch (e) {
    // Defensive: no input should reach here, but the compiler must never crash the UI.
    diagnostics.push(makeDiagnostic("GEN001", "generator", `Internal compiler error: ${e instanceof Error ? e.message : String(e)}`, undefined));
    result.success = false;
    return finish();
  }
}
