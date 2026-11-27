/**
 * Diagnostic model shared by every compiler stage.
 *
 * Positions are 1-based (line, column) and 0-based (offset) — the same
 * convention Monaco uses for line/column, so the UI can map them directly.
 */

export interface SourcePosition {
  /** 1-based line number */
  line: number;
  /** 1-based column number */
  column: number;
  /** 0-based character offset into the source */
  offset: number;
}

export interface SourceLocation {
  start: SourcePosition;
  /** Exclusive end position */
  end: SourcePosition;
}

export type Severity = "error" | "warning" | "info";

export type DiagnosticStage =
  | "lexer"
  | "parser"
  | "semantic"
  | "ir"
  | "generator"
  | "validation";

export interface Diagnostic {
  code: DiagnosticCode;
  severity: Severity;
  stage: DiagnosticStage;
  message: string;
  /** Longer explanation of why this is a problem. */
  explanation?: string;
  /** Deterministic suggested correction, when one exists. */
  suggestion?: string;
  /** Contextual labels, e.g. { Endpoint: "CreateStudent", Field: "age" } */
  context?: Record<string, string>;
  /** Source range. Absent only for diagnostics not tied to source (e.g. GEN). */
  location?: SourceLocation;
}

/**
 * Catalogue of every diagnostic code the compiler can emit.
 * The docs page and DSL specification are generated from / tested against this table.
 */
export const DIAGNOSTIC_CODES = {
  // Lexical
  LEX001: { severity: "error", title: "Invalid character" },
  LEX002: { severity: "error", title: "Unterminated string literal" },
  LEX003: { severity: "error", title: "Malformed number literal" },
  LEX004: { severity: "error", title: "Invalid escape sequence" },
  // Syntax
  PAR001: { severity: "error", title: "Unexpected token" },
  PAR002: { severity: "error", title: "Missing closing brace" },
  PAR003: { severity: "error", title: "Missing API declaration" },
  PAR004: { severity: "error", title: "Invalid statement ordering" },
  PAR005: { severity: "error", title: "Duplicate API declaration" },
  PAR006: { severity: "error", title: "Expected value" },
  PAR007: { severity: "error", title: "Nesting too deep" },
  // Semantic errors
  SEM001: { severity: "error", title: "Duplicate endpoint" },
  SEM002: { severity: "error", title: "Undeclared path parameter" },
  SEM003: { severity: "error", title: "Invalid constraint for type" },
  SEM004: { severity: "error", title: "Invalid bounds" },
  SEM005: { severity: "error", title: "Duplicate field" },
  SEM006: { severity: "error", title: "Duplicate parameter" },
  SEM007: { severity: "error", title: "Invalid HTTP method" },
  SEM008: { severity: "error", title: "Invalid status code" },
  SEM009: { severity: "error", title: "Invalid enumeration" },
  SEM010: { severity: "error", title: "Path parameter not used in path" },
  SEM011: { severity: "error", title: "Invalid path" },
  SEM012: { severity: "error", title: "Undefined type" },
  SEM013: { severity: "error", title: "Duplicate model" },
  SEM014: { severity: "error", title: "Recursive model" },
  SEM015: { severity: "error", title: "Duplicate response status" },
  SEM016: { severity: "error", title: "Conflicting modifiers" },
  SEM017: { severity: "error", title: "Duplicate constraint" },
  SEM018: { severity: "error", title: "Missing METHOD or PATH" },
  SEM019: { severity: "error", title: "Duplicate operation" },
  SEM020: { severity: "error", title: "Optional path parameter" },
  SEM021: { severity: "error", title: "Reserved schema name" },
  SEM022: { severity: "error", title: "Invalid API declaration" },
  SEM023: { severity: "error", title: "Unsupported parameter type" },
  SEM024: { severity: "error", title: "Missing response" },
  SEM025: { severity: "error", title: "Schema nesting too deep" },
  SEM026: { severity: "error", title: "Reserved identifier" },
  // Semantic warnings
  SEM101: { severity: "warning", title: "Request body on body-less method" },
  SEM102: { severity: "warning", title: "No success response" },
  SEM103: { severity: "warning", title: "Version is not semantic" },
  SEM104: { severity: "warning", title: "Unused model" },
  SEM105: { severity: "warning", title: "Redundant modifier" },
  SEM106: { severity: "warning", title: "Body on no-content response" },
  // Generation / artifact validation
  GEN001: { severity: "error", title: "Artifact generation failed" },
  GEN002: { severity: "error", title: "Generated artifact failed validation" },
} as const satisfies Record<string, { severity: Severity; title: string }>;

export type DiagnosticCode = keyof typeof DIAGNOSTIC_CODES;

export function makeDiagnostic(
  code: DiagnosticCode,
  stage: DiagnosticStage,
  message: string,
  location: SourceLocation | undefined,
  extra: Partial<Pick<Diagnostic, "explanation" | "suggestion" | "context">> = {},
): Diagnostic {
  return {
    code,
    severity: DIAGNOSTIC_CODES[code].severity,
    stage,
    message,
    location,
    ...extra,
  };
}

export function countBySeverity(diagnostics: readonly Diagnostic[]) {
  let errors = 0;
  let warnings = 0;
  let infos = 0;
  for (const d of diagnostics) {
    if (d.severity === "error") errors++;
    else if (d.severity === "warning") warnings++;
    else infos++;
  }
  return { errors, warnings, infos };
}

export function hasErrors(diagnostics: readonly Diagnostic[]): boolean {
  return diagnostics.some((d) => d.severity === "error");
}

/** Sort by position, diagnostics without a location last. */
export function sortDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return [...diagnostics].sort((a, b) => {
    const ao = a.location?.start.offset ?? Number.MAX_SAFE_INTEGER;
    const bo = b.location?.start.offset ?? Number.MAX_SAFE_INTEGER;
    return ao - bo;
  });
}

/** Plain-text rendering used by tests and the copy-to-clipboard action. */
export function formatDiagnostic(d: Diagnostic): string {
  const lines: string[] = [];
  lines.push(`${d.stage.toUpperCase()} ${d.severity.toUpperCase()} ${d.code}: ${d.message}`);
  if (d.context) {
    for (const [k, v] of Object.entries(d.context)) lines.push(`  ${k}: ${v}`);
  }
  if (d.explanation) lines.push(`  Reason: ${d.explanation}`);
  if (d.suggestion) lines.push(`  Suggestion: ${d.suggestion}`);
  if (d.location) {
    lines.push(`  Location: Line ${d.location.start.line}, Column ${d.location.start.column}`);
  }
  return lines.join("\n");
}
