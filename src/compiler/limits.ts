/**
 * Implementation limits shared by the parser, semantic analyser and generators.
 * Documented in docs/DSL_SPECIFICATION.md §6.
 */

/** Maximum nesting of OBJECT / ARRAY levels in one schema, including levels reached through MODEL references. */
export const MAX_SCHEMA_DEPTH = 32;

/** Identifiers that would corrupt plain JavaScript objects used by generators and validators. */
export const RESERVED_IDENTIFIERS: ReadonlySet<string> = new Set(["__proto__"]);
