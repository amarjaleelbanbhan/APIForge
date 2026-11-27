/**
 * Public API of the APIForge compiler. The UI imports from here only.
 * Nothing in src/compiler depends on React or the DOM.
 */
export * from "./diagnostics";
export * from "./lexer/tokens";
export { tokenize, Lexer, type LexResult } from "./lexer/lexer";
export type * from "./ast/nodes";
export { parse, Parser, type ParseResult } from "./parser/parser";
export { analyze, SemanticAnalyzer, HTTP_METHODS, type SymbolTable, type SemanticResult } from "./semantic/analyzer";
export type * from "./ir/types";
export { buildIR } from "./ir/builder";
export { generateOpenApi, openApiToYaml, type OpenApiDocument } from "./generators/openapi";
export { generateJsonSchema, toJsonSchema, type JsonSchemaBundle } from "./generators/json-schema";
export { generateTypeScript } from "./generators/typescript";
export { generateValidators } from "./generators/validators";
export { generateScenarios, ExampleFactory, type ScenarioSuite, type TestScenario } from "./generators/scenarios";
export { collectNamedSchemas, schemaNames, apiSlug, type NamedSchema } from "./generators/naming";
export { RuntimeValidator, parseJsonInput, type ValidationOutcome, type ValidationIssue } from "./validation/runtime";
export { runScenarios, type ScenarioRunResult } from "./validation/scenario-runner";
export * from "./pipeline/compile";
