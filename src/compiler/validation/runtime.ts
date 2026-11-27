import Ajv2020, { type ErrorObject, type ValidateFunction } from "ajv/dist/2020";
import addFormats from "ajv-formats";
import type { JsonSchemaBundle } from "../generators/json-schema";

export interface ValidationIssue {
  /** JSON pointer to the offending value ("" is the root). */
  instancePath: string;
  keyword: string;
  message: string;
  params: Record<string, unknown>;
}

export interface ValidationOutcome {
  valid: boolean;
  issues: ValidationIssue[];
}

function toIssue(e: ErrorObject): ValidationIssue {
  let message = e.message ?? "is invalid";
  if (e.keyword === "required") message = `missing required property '${String(e.params.missingProperty)}'`;
  if (e.keyword === "additionalProperties") message = `unknown property '${String(e.params.additionalProperty)}' is not allowed`;
  if (e.keyword === "enum") message = `must be one of ${JSON.stringify(e.params.allowedValues)}`;
  return { instancePath: e.instancePath, keyword: e.keyword, message, params: e.params as Record<string, unknown> };
}

/**
 * Validates JSON values against schemas in a generated JSON Schema bundle using
 * Ajv (draft 2020-12, strict mode, ajv-formats). No user-provided code is executed:
 * Ajv compiles the *generated schema*, never source text from the editor.
 */
export class RuntimeValidator {
  private readonly ajv: Ajv2020;
  private readonly cache = new Map<string, ValidateFunction>();

  constructor(private readonly bundle: JsonSchemaBundle) {
    // ownProperties: without it Ajv treats inherited members (toString, constructor, ...) as
    // present, so a payload omitting a field named "toString" would be rejected.
    this.ajv = new Ajv2020({ allErrors: true, strict: true, ownProperties: true });
    addFormats(this.ajv);
    this.ajv.addSchema(bundle);
  }

  has(name: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.bundle.$defs, name);
  }

  /** Compiles every schema in the bundle; throws on an invalid schema. */
  compileAll(): void {
    for (const name of Object.keys(this.bundle.$defs)) this.getValidator(name);
  }

  validate(name: string, value: unknown): ValidationOutcome {
    const fn = this.getValidator(name);
    const valid = fn(value) as boolean;
    return { valid, issues: valid ? [] : (fn.errors ?? []).map(toIssue) };
  }

  private getValidator(name: string): ValidateFunction {
    if (!this.has(name)) throw new Error(`Unknown schema '${name}'`);
    let fn = this.cache.get(name);
    if (!fn) {
      fn = this.ajv.compile({ $ref: `${this.bundle.$id}#/$defs/${name}` });
      this.cache.set(name, fn);
    }
    return fn;
  }
}

/** Parses user-entered JSON without executing anything; returns a readable error. */
export function parseJsonInput(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (text.trim() === "") return { ok: false, error: "Input is empty. Enter a JSON value." };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    return { ok: false, error: `Invalid JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
}
