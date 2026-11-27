import type {
  ApiNode,
  ArrayTypeNode,
  DescriptionModifier,
  EndpointNode,
  FieldNode,
  Identifier,
  Literal,
  ModelNode,
  ModifierNode,
  NumberLiteral,
  ObjectTypeNode,
  ParameterNode,
  ProgramNode,
  ResponseNode,
  StringLiteral,
  TypeNode,
} from "../ast/nodes";
import { makeDiagnostic, type Diagnostic, type SourceLocation, type SourcePosition } from "../diagnostics";
import type { Token, TokenType } from "../lexer/tokens";
import { MAX_SCHEMA_DEPTH } from "../limits";

export interface ParseResult {
  ast: ProgramNode;
  diagnostics: Diagnostic[];
}

/** Thrown when nesting exceeds MAX_SCHEMA_DEPTH; aborts the parse to protect the call stack. */
class NestingLimitError extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(diagnostic.message);
  }
}

class ParseError extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(diagnostic.message);
  }
}

const TOP_LEVEL_KEYWORDS = new Set(["API", "ENDPOINT", "MODEL"]);
const ENDPOINT_STATEMENTS = new Set(["METHOD", "PATH", "DESCRIPTION", "PARAM", "QUERY", "FIELD", "RESPONSE"]);
const MODIFIER_KEYWORDS = new Set([
  "REQUIRED",
  "OPTIONAL",
  "EMAIL",
  "RANGE",
  "MIN_LENGTH",
  "MAX_LENGTH",
  "MIN_ITEMS",
  "MAX_ITEMS",
  "ENUM",
  "DESCRIPTION",
]);
const PRIMITIVES = new Set(["STRING", "INTEGER", "NUMBER", "BOOLEAN"]);

/**
 * Ordering rank of endpoint statements. A statement whose rank is lower than one
 * already seen in the same endpoint violates the documented ordering.
 */
const STATEMENT_RANK: Record<string, number> = {
  METHOD: 0,
  PATH: 1,
  DESCRIPTION: 2,
  PARAM: 3,
  QUERY: 3,
  FIELD: 4,
  RESPONSE: 5,
};
const RANK_LABEL = ["METHOD", "PATH", "DESCRIPTION", "PARAM/QUERY", "FIELD", "RESPONSE"];

function describe(token: Token): string {
  switch (token.type) {
    case "EOF":
      return "end of file";
    case "STRING":
      return `string ${token.lexeme}`;
    case "KEYWORD":
      return `keyword '${token.lexeme}'`;
    case "IDENTIFIER":
      return `identifier '${token.lexeme}'`;
    default:
      return `'${token.lexeme}'`;
  }
}

function startOf(token: Token): SourcePosition {
  return { line: token.line, column: token.column, offset: token.start };
}

function endOf(token: Token): SourcePosition {
  return { line: token.endLine, column: token.endColumn, offset: token.end };
}

function tokenLocation(token: Token): SourceLocation {
  return { start: startOf(token), end: endOf(token) };
}

/**
 * Recursive-descent parser. One method per grammar production (see
 * docs/DSL_SPECIFICATION.md). Errors are collected, not thrown to the caller:
 * the parser synchronises at statement and declaration boundaries so a single
 * mistake does not hide the rest of the file.
 */
export class Parser {
  private pos = 0;
  private depth = 0;
  private readonly diagnostics: Diagnostic[] = [];

  constructor(private readonly tokens: readonly Token[]) {
    if (tokens.length === 0 || tokens[tokens.length - 1].type !== "EOF") {
      throw new Error("Parser requires a token stream terminated by EOF");
    }
  }

  parse(): ParseResult {
    const first = this.peek();
    let api: ApiNode | undefined;
    const models: ModelNode[] = [];
    const endpoints: EndpointNode[] = [];

    if (!this.check("KEYWORD", "API")) {
      this.diagnostics.push(
        makeDiagnostic("PAR003", "parser", `Expected API declaration, found ${describe(first)}`, tokenLocation(first), {
          explanation: "Every contract must begin with an API declaration naming the API and its version.",
          suggestion: 'API MyApi VERSION "1.0.0"',
        }),
      );
    }

    while (!this.check("EOF")) {
      const token = this.peek();
      try {
        if (this.check("KEYWORD", "API")) {
          const node = this.parseApi();
          if (api) {
            this.diagnostics.push(
              makeDiagnostic("PAR005", "parser", "Duplicate API declaration", node.location, {
                explanation: "A contract file describes exactly one API.",
                suggestion: "Remove this API declaration.",
              }),
            );
          } else if (models.length > 0 || endpoints.length > 0) {
            api = node;
            this.diagnostics.push(
              makeDiagnostic("PAR004", "parser", "API declaration must be the first statement in the file", node.location, {
                suggestion: "Move the API declaration to the top of the file.",
              }),
            );
          } else {
            api = node;
          }
        } else if (this.check("KEYWORD", "ENDPOINT")) {
          endpoints.push(this.parseEndpoint());
        } else if (this.check("KEYWORD", "MODEL")) {
          models.push(this.parseModel());
        } else {
          throw this.error("PAR001", `Unexpected ${describe(token)}; expected ENDPOINT or MODEL`, token, {
            explanation: "Only API, MODEL and ENDPOINT declarations may appear at the top level.",
          });
        }
      } catch (e) {
        if (e instanceof NestingLimitError) {
          // Recovering inside a pathologically deep structure would only produce noise.
          this.diagnostics.push(e.diagnostic);
          this.pos = this.tokens.length - 1;
          break;
        }
        this.recover(e);
        this.synchronizeTopLevel();
      }
    }

    const eof = this.peek();
    const ast: ProgramNode = {
      type: "Program",
      api,
      models,
      endpoints,
      location: { start: { line: 1, column: 1, offset: 0 }, end: endOf(eof) },
    };
    return { ast, diagnostics: this.diagnostics };
  }

  // -------------------------------------------------------------- productions

  /** api_decl = "API" IDENT "VERSION" STRING [ "DESCRIPTION" STRING ] */
  private parseApi(): ApiNode {
    const start = this.expectKeyword("API");
    const name = this.parseIdentifier("API name");
    this.expectKeyword("VERSION", "Expected VERSION after the API name");
    const version = this.parseString("version string");
    let description: StringLiteral | undefined;
    if (this.check("KEYWORD", "DESCRIPTION")) {
      this.advance();
      description = this.parseString("description");
    }
    return { type: "Api", name, version, description, location: this.span(start) };
  }

  /** model_decl = "MODEL" IDENT "{" [ "DESCRIPTION" STRING ] { field_stmt } "}" */
  private parseModel(): ModelNode {
    const start = this.expectKeyword("MODEL");
    const name = this.parseIdentifier("model name");
    const open = this.expect("LBRACE", `Expected '{' to open model '${name.name}'`);
    let description: StringLiteral | undefined;
    const fields: FieldNode[] = [];
    let sawField = false;

    while (true) {
      const token = this.peek();
      if (this.check("RBRACE")) {
        this.advance();
        break;
      }
      if (this.isBlockTerminator()) {
        this.reportMissingBrace(open, `model '${name.name}'`);
        break;
      }
      const statementStart = this.pos;
      try {
        if (this.check("KEYWORD", "DESCRIPTION")) {
          const descStart = this.advance();
          const text = this.parseString("description");
          if (description || sawField) {
            this.diagnostics.push(
              makeDiagnostic("PAR004", "parser", "DESCRIPTION must appear once, before the model's fields", this.span(descStart)),
            );
          } else {
            description = text;
          }
        } else if (this.check("KEYWORD", "FIELD")) {
          fields.push(this.parseField());
          sawField = true;
        } else {
          throw this.error("PAR001", `Unexpected ${describe(token)} in model '${name.name}'; expected FIELD or '}'`, token);
        }
      } catch (e) {
        this.recover(e);
        this.synchronizeStatement(statementStart);
      }
    }
    return { type: "Model", name, description, fields, location: this.span(start) };
  }

  /** endpoint_decl = "ENDPOINT" IDENT "{" endpoint_body "}" */
  private parseEndpoint(): EndpointNode {
    const start = this.expectKeyword("ENDPOINT");
    const name = this.parseIdentifier("endpoint name");
    const open = this.expect("LBRACE", `Expected '{' to open endpoint '${name.name}'`);

    const node: EndpointNode = {
      type: "Endpoint",
      name,
      parameters: [],
      fields: [],
      responses: [],
      location: tokenLocation(start),
    };
    let maxRank = -1;

    while (true) {
      const token = this.peek();
      if (this.check("RBRACE")) {
        this.advance();
        break;
      }
      if (this.isBlockTerminator()) {
        this.reportMissingBrace(open, `endpoint '${name.name}'`);
        break;
      }
      const statementStart = this.pos;
      try {
        if (token.type !== "KEYWORD" || !ENDPOINT_STATEMENTS.has(token.lexeme)) {
          throw this.error(
            "PAR001",
            `Unexpected ${describe(token)} in endpoint '${name.name}'; expected a statement (METHOD, PATH, DESCRIPTION, PARAM, QUERY, FIELD, RESPONSE) or '}'`,
            token,
          );
        }
        const keyword = token.lexeme;
        const rank = STATEMENT_RANK[keyword];
        const outOfOrder = rank < maxRank;
        const before = RANK_LABEL[maxRank];
        maxRank = Math.max(maxRank, rank);

        const stmtStart = this.peek();
        switch (keyword) {
          case "METHOD": {
            this.advance();
            const value = this.parseIdentifier("HTTP method");
            if (node.method) this.reportDuplicateStatement("METHOD", this.span(stmtStart));
            else node.method = { type: "Method", value, location: this.span(stmtStart) };
            break;
          }
          case "PATH": {
            this.advance();
            const value = this.parseString("path string");
            if (node.path) this.reportDuplicateStatement("PATH", this.span(stmtStart));
            else node.path = { type: "Path", value, location: this.span(stmtStart) };
            break;
          }
          case "DESCRIPTION": {
            this.advance();
            const value = this.parseString("description");
            if (node.description) this.reportDuplicateStatement("DESCRIPTION", this.span(stmtStart));
            else node.description = value;
            break;
          }
          case "PARAM":
          case "QUERY":
            node.parameters.push(this.parseParameter());
            break;
          case "FIELD":
            node.fields.push(this.parseField());
            break;
          case "RESPONSE":
            node.responses.push(this.parseResponse());
            break;
        }
        if (outOfOrder) {
          this.diagnostics.push(
            makeDiagnostic("PAR004", "parser", `${keyword} statement cannot appear after ${before}`, this.span(stmtStart), {
              context: { Endpoint: name.name },
              explanation: "Endpoint statements must follow the order METHOD, PATH, DESCRIPTION, PARAM/QUERY, FIELD, RESPONSE.",
              suggestion: `Move this ${keyword} statement before the first ${before} statement.`,
            }),
          );
        }
      } catch (e) {
        this.recover(e);
        this.synchronizeStatement(statementStart);
      }
    }

    node.location = this.span(start);
    return node;
  }

  /** param_stmt = ( "PARAM" | "QUERY" ) IDENT type { modifier } */
  private parseParameter(): ParameterNode {
    const start = this.advance();
    const where = start.lexeme === "PARAM" ? "path" : "query";
    const name = this.parseIdentifier("parameter name");
    const dataType = this.parseType();
    const modifiers = this.parseModifiers();
    return { type: "Parameter", in: where, name, dataType, modifiers, location: this.span(start) };
  }

  /** field_stmt = "FIELD" IDENT type { modifier } */
  private parseField(): FieldNode {
    const start = this.expectKeyword("FIELD");
    const name = this.parseIdentifier("field name");
    const dataType = this.parseType();
    const modifiers = this.parseModifiers();
    return { type: "Field", name, dataType, modifiers, location: this.span(start) };
  }

  /** response_stmt = "RESPONSE" INTEGER [ "DESCRIPTION" STRING ] [ [ "ARRAY" ] object_block ] */
  private parseResponse(): ResponseNode {
    const start = this.expectKeyword("RESPONSE");
    const statusToken = this.peek();
    if (statusToken.type !== "INTEGER") {
      throw this.error("PAR006", `Expected an HTTP status code after RESPONSE, found ${describe(statusToken)}`, statusToken, {
        suggestion: "RESPONSE 200",
      });
    }
    const status = this.parseNumber("status code");
    let description: StringLiteral | undefined;
    if (this.check("KEYWORD", "DESCRIPTION")) {
      this.advance();
      description = this.parseString("description");
    }
    let body: ResponseNode["body"];
    if (this.check("KEYWORD", "ARRAY") || this.check("LBRACE")) {
      const bodyStart = this.peek();
      const isArray = this.check("KEYWORD", "ARRAY");
      if (isArray) this.advance();
      const block = this.parseObjectBlock(`response ${status.raw}`);
      body = { isArray, fields: block.fields, location: this.span(bodyStart) };
    }
    return { type: "Response", status, description, body, location: this.span(start) };
  }

  /** type = primitive | "OBJECT" object_block | "ARRAY" "OF" type | IDENT */
  private parseType(): TypeNode {
    const token = this.peek();
    if (this.check("KEYWORD", "OBJECT") || this.check("KEYWORD", "ARRAY")) {
      this.enterNesting(token);
      try {
        return this.parseTypeInner(token);
      } finally {
        this.depth--;
      }
    }
    return this.parseTypeInner(token);
  }

  private enterNesting(token: Token): void {
    this.depth++;
    if (this.depth > MAX_SCHEMA_DEPTH) {
      throw new NestingLimitError(
        makeDiagnostic("PAR007", "parser", `Types are nested more than ${MAX_SCHEMA_DEPTH} levels deep`, tokenLocation(token), {
          explanation: `APIForge supports at most ${MAX_SCHEMA_DEPTH} nested OBJECT/ARRAY levels in one schema.`,
          suggestion: "Flatten the structure or extract parts into MODEL declarations.",
        }),
      );
    }
  }

  private parseTypeInner(token: Token): TypeNode {
    if (token.type === "KEYWORD" && PRIMITIVES.has(token.lexeme)) {
      this.advance();
      return { type: "PrimitiveType", name: token.lexeme as "STRING", location: tokenLocation(token) };
    }
    if (this.check("KEYWORD", "OBJECT")) {
      this.advance();
      const block = this.parseObjectBlock("object");
      return { ...block, location: this.span(token) };
    }
    if (this.check("KEYWORD", "ARRAY")) {
      this.advance();
      this.expectKeyword("OF", "Expected OF after ARRAY (e.g. ARRAY OF STRING)");
      const element = this.parseType();
      const node: ArrayTypeNode = { type: "ArrayType", element, location: this.span(token) };
      return node;
    }
    if (token.type === "IDENTIFIER") {
      this.advance();
      return { type: "TypeReference", name: token.lexeme, location: tokenLocation(token) };
    }
    throw this.error("PAR006", `Expected a type, found ${describe(token)}`, token, {
      explanation: "A type is STRING, INTEGER, NUMBER, BOOLEAN, OBJECT { ... }, ARRAY OF <type>, or the name of a MODEL.",
    });
  }

  /** object_block = "{" { field_stmt } "}" */
  private parseObjectBlock(owner: string): ObjectTypeNode {
    const open = this.expect("LBRACE", `Expected '{' to open ${owner} fields`);
    const fields: FieldNode[] = [];
    while (true) {
      const token = this.peek();
      if (this.check("RBRACE")) {
        this.advance();
        break;
      }
      if (this.isBlockTerminator()) {
        this.reportMissingBrace(open, owner);
        break;
      }
      if (!this.check("KEYWORD", "FIELD")) {
        // Inside a nested block we cannot safely synchronise past statements of the
        // enclosing endpoint, so treat any non-FIELD statement keyword as a missing brace.
        if (token.type === "KEYWORD" && ENDPOINT_STATEMENTS.has(token.lexeme)) {
          this.reportMissingBrace(open, owner);
          break;
        }
        this.diagnostics.push(
          makeDiagnostic("PAR001", "parser", `Unexpected ${describe(token)} in ${owner} block; expected FIELD or '}'`, tokenLocation(token)),
        );
        this.synchronizeStatement(this.pos);
        continue;
      }
      const statementStart = this.pos;
      try {
        fields.push(this.parseField());
      } catch (e) {
        this.recover(e);
        this.synchronizeStatement(statementStart);
      }
    }
    return { type: "ObjectType", fields, location: this.span(open) };
  }

  private parseModifiers(): ModifierNode[] {
    const modifiers: ModifierNode[] = [];
    while (this.peek().type === "KEYWORD" && MODIFIER_KEYWORDS.has(this.peek().lexeme)) {
      modifiers.push(this.parseModifier());
    }
    const next = this.peek();
    const ok =
      next.type === "RBRACE" ||
      next.type === "EOF" ||
      (next.type === "KEYWORD" && (ENDPOINT_STATEMENTS.has(next.lexeme) || TOP_LEVEL_KEYWORDS.has(next.lexeme)));
    if (!ok) {
      throw this.error("PAR001", `Unexpected ${describe(next)}; expected a constraint, a new statement, or '}'`, next, {
        explanation:
          "Valid modifiers are REQUIRED, OPTIONAL, EMAIL, RANGE a TO b, MIN_LENGTH n, MAX_LENGTH n, MIN_ITEMS n, MAX_ITEMS n, ENUM [...] and DESCRIPTION \"...\".",
      });
    }
    return modifiers;
  }

  private parseModifier(): ModifierNode {
    const token = this.advance();
    switch (token.lexeme) {
      case "REQUIRED":
        return { type: "Required", location: tokenLocation(token) };
      case "OPTIONAL":
        return { type: "Optional", location: tokenLocation(token) };
      case "EMAIL":
        return { type: "EmailConstraint", location: tokenLocation(token) };
      case "RANGE": {
        const min = this.parseNumber("range minimum");
        this.expectKeyword("TO", "Expected TO between range bounds (e.g. RANGE 1 TO 10)");
        const max = this.parseNumber("range maximum");
        return { type: "RangeConstraint", min, max, location: this.span(token) };
      }
      case "MIN_LENGTH":
      case "MAX_LENGTH": {
        const value = this.parseNumber(`${token.lexeme} value`);
        return { type: "LengthConstraint", kind: token.lexeme, value, location: this.span(token) };
      }
      case "MIN_ITEMS":
      case "MAX_ITEMS": {
        const value = this.parseNumber(`${token.lexeme} value`);
        return { type: "ItemsConstraint", kind: token.lexeme, value, location: this.span(token) };
      }
      case "ENUM": {
        this.expect("LBRACKET", "Expected '[' after ENUM");
        const values: Literal[] = [];
        if (!this.check("RBRACKET")) {
          values.push(this.parseLiteral());
          while (this.check("COMMA")) {
            this.advance();
            values.push(this.parseLiteral());
          }
        }
        this.expect("RBRACKET", "Expected ',' or ']' in ENUM list");
        return { type: "EnumConstraint", values, location: this.span(token) };
      }
      case "DESCRIPTION": {
        const text = this.parseString("description");
        const node: DescriptionModifier = { type: "Description", text, location: this.span(token) };
        return node;
      }
    }
    /* istanbul ignore next -- guarded by MODIFIER_KEYWORDS */
    throw this.error("PAR001", `Unknown modifier ${describe(token)}`, token);
  }

  private parseLiteral(): Literal {
    const token = this.peek();
    if (token.type === "STRING") return this.parseString("enum value");
    if (token.type === "INTEGER" || token.type === "NUMBER") return this.parseNumber("enum value");
    throw this.error("PAR006", `Expected a string or number literal, found ${describe(token)}`, token);
  }

  // ------------------------------------------------------------- terminals

  private parseIdentifier(what: string): Identifier {
    const token = this.peek();
    if (token.type !== "IDENTIFIER") {
      const hint =
        token.type === "KEYWORD"
          ? { explanation: `'${token.lexeme}' is a reserved keyword and cannot be used as a name.` }
          : {};
      throw this.error("PAR006", `Expected ${what}, found ${describe(token)}`, token, hint);
    }
    this.advance();
    return { type: "Identifier", name: token.lexeme, location: tokenLocation(token) };
  }

  private parseString(what: string): StringLiteral {
    const token = this.peek();
    if (token.type !== "STRING") {
      throw this.error("PAR006", `Expected ${what} (a double-quoted string), found ${describe(token)}`, token);
    }
    this.advance();
    return { type: "StringLiteral", value: String(token.value ?? ""), location: tokenLocation(token) };
  }

  private parseNumber(what: string): NumberLiteral {
    const token = this.peek();
    if (token.type !== "INTEGER" && token.type !== "NUMBER") {
      throw this.error("PAR006", `Expected ${what} (a number), found ${describe(token)}`, token);
    }
    this.advance();
    return {
      type: "NumberLiteral",
      value: Number(token.value),
      isInteger: token.type === "INTEGER",
      raw: token.lexeme,
      location: tokenLocation(token),
    };
  }

  // --------------------------------------------------------------- helpers

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private previous(): Token {
    return this.tokens[Math.max(0, this.pos - 1)];
  }

  private advance(): Token {
    const token = this.tokens[this.pos];
    if (token.type !== "EOF") this.pos++;
    return token;
  }

  private check(type: TokenType, lexeme?: string): boolean {
    const token = this.peek();
    return token.type === type && (lexeme === undefined || token.lexeme === lexeme);
  }

  private expect(type: TokenType, message: string): Token {
    if (this.check(type)) return this.advance();
    const token = this.peek();
    throw this.error("PAR001", `${message}, found ${describe(token)}`, token);
  }

  private expectKeyword(keyword: string, message?: string): Token {
    if (this.check("KEYWORD", keyword)) return this.advance();
    const token = this.peek();
    throw this.error("PAR001", `${message ?? `Expected ${keyword}`}, found ${describe(token)}`, token);
  }

  /** Location from `start` token to the end of the most recently consumed token. */
  private span(start: Token): SourceLocation {
    const last = this.pos > 0 ? this.previous() : start;
    const end = last.end >= start.end ? endOf(last) : endOf(start);
    return { start: startOf(start), end };
  }

  /** EOF or a top-level keyword while inside a block means a `}` was never written. */
  private isBlockTerminator(): boolean {
    const token = this.peek();
    return token.type === "EOF" || (token.type === "KEYWORD" && TOP_LEVEL_KEYWORDS.has(token.lexeme));
  }

  private reportMissingBrace(open: Token, owner: string): void {
    const found = this.peek();
    this.diagnostics.push(
      makeDiagnostic("PAR002", "parser", `Missing closing '}' for ${owner}`, tokenLocation(open), {
        explanation: `The block opened here is still open when the parser reached ${describe(found)} (line ${found.line}, column ${found.column}).`,
        suggestion: "Add '}' at the end of the block.",
      }),
    );
  }

  private reportDuplicateStatement(keyword: string, location: SourceLocation): void {
    this.diagnostics.push(
      makeDiagnostic("PAR004", "parser", `${keyword} may appear only once per endpoint`, location, {
        suggestion: `Remove the duplicate ${keyword} statement.`,
      }),
    );
  }

  private error(
    code: "PAR001" | "PAR006",
    message: string,
    token: Token,
    extra: Partial<Pick<Diagnostic, "explanation" | "suggestion" | "context">> = {},
  ): ParseError {
    return new ParseError(makeDiagnostic(code, "parser", message, tokenLocation(token), extra));
  }

  private recover(e: unknown): void {
    if (e instanceof NestingLimitError) throw e;
    if (e instanceof ParseError) {
      this.diagnostics.push(e.diagnostic);
      return;
    }
    throw e;
  }

  /**
   * Skip to the start of the next statement inside a block (or the block end).
   * If nothing was consumed since the failing statement began, one token is
   * skipped first so recovery always makes progress.
   */
  private synchronizeStatement(statementStart: number): void {
    if (this.pos === statementStart) this.advance();
    while (!this.check("EOF")) {
      const token = this.peek();
      if (
        token.type === "RBRACE" ||
        (token.type === "KEYWORD" && (ENDPOINT_STATEMENTS.has(token.lexeme) || TOP_LEVEL_KEYWORDS.has(token.lexeme)))
      ) {
        return;
      }
      this.advance();
    }
  }

  private synchronizeTopLevel(): void {
    const startPos = this.pos;
    let depth = 0;
    while (!this.check("EOF")) {
      const token = this.peek();
      if (token.type === "LBRACE") depth++;
      if (token.type === "RBRACE") depth = Math.max(0, depth - 1);
      if (
        this.pos > startPos &&
        depth === 0 &&
        token.type === "KEYWORD" &&
        TOP_LEVEL_KEYWORDS.has(token.lexeme)
      ) {
        return;
      }
      this.advance();
    }
  }
}

export function parse(tokens: readonly Token[]): ParseResult {
  return new Parser(tokens).parse();
}
