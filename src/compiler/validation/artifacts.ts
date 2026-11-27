import Ajv2020, { type ValidateFunction } from "ajv/dist/2020";
import addFormats from "ajv-formats";
import type { JsonSchemaBundle } from "../generators/json-schema";
import type { OpenApiDocument } from "../generators/openapi";
import oasSchema from "./oas-3.1-schema.json";
import { RuntimeValidator } from "./runtime";

export interface ArtifactCheck {
  /** "passed" | "failed" for checks that ran; "not-run" when no in-browser validator exists. */
  status: "passed" | "failed" | "not-run";
  validator: string;
  errors: string[];
}

let oasValidator: ValidateFunction | undefined;

/**
 * The official schema points every Schema Object at `$dynamicRef: "#meta"`, whose
 * default target is `$defs/schema` ({ type: [object, boolean] }). Ajv's $dynamicRef
 * resolution mis-resolves this anchor inside unevaluatedProperties, so we replace
 * the dynamic reference with the static reference it resolves to for the base
 * OpenAPI dialect. The validation rules are otherwise unchanged.
 */
function staticOasSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(staticOasSchema);
  if (node && typeof node === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "$dynamicRef" && v === "#meta") out.$ref = "#/$defs/schema";
      else if (k === "$dynamicAnchor") continue;
      else out[k] = staticOasSchema(v);
    }
    return out;
  }
  return node;
}

function getOasValidator(): ValidateFunction {
  if (!oasValidator) {
    // The official schema uses formats such as uri-reference and regex; strict mode is
    // relaxed only for compiling this third-party schema, never for generated schemas.
    const ajv = new Ajv2020({ allErrors: true, strict: false, ownProperties: true });
    addFormats(ajv);
    // "media-range" (e.g. application/json) is used only for content-type keys; the
    // generator always emits "application/json", so the format is accepted as-is.
    ajv.addFormat("media-range", true);
    oasValidator = ajv.compile(staticOasSchema(oasSchema) as object);
  }
  return oasValidator;
}

/**
 * Structural validation of the OpenAPI document against the official
 * OpenAPI 3.1 JSON Schema (schema id 2021-04-15), plus the referential checks
 * that schema cannot express.
 */
export function validateOpenApi(document: OpenApiDocument): ArtifactCheck {
  const errors: string[] = [];
  const validate = getOasValidator();
  if (!validate(document)) {
    for (const e of validate.errors ?? []) errors.push(`${e.instancePath || "/"} ${e.message ?? "is invalid"}`);
  }

  // Every $ref must point at an existing component schema.
  const names = new Set(Object.keys(document.components.schemas));
  const visit = (node: unknown, at: string) => {
    if (Array.isArray(node)) node.forEach((v, i) => visit(v, `${at}/${i}`));
    else if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        if (k === "$ref" && typeof v === "string") {
          const name = v.replace("#/components/schemas/", "");
          if (!v.startsWith("#/components/schemas/") || !names.has(name)) errors.push(`${at} unresolved $ref ${v}`);
        } else visit(v, `${at}/${k}`);
      }
    }
  };
  visit(document, "");

  // Path templates and path parameters must agree.
  for (const [path, item] of Object.entries(document.paths)) {
    const placeholders = [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
    for (const [method, op] of Object.entries(item)) {
      const params = ((op as { parameters?: { name: string; in: string; required?: boolean }[] }).parameters ?? []).filter((p) => p.in === "path");
      for (const name of placeholders) {
        const p = params.find((x) => x.name === name);
        if (!p) errors.push(`${method.toUpperCase()} ${path}: missing path parameter '${name}'`);
        else if (p.required !== true) errors.push(`${method.toUpperCase()} ${path}: path parameter '${name}' must be required`);
      }
      for (const p of params) {
        if (!placeholders.includes(p.name)) errors.push(`${method.toUpperCase()} ${path}: path parameter '${p.name}' not in template`);
      }
    }
  }

  return { status: errors.length === 0 ? "passed" : "failed", validator: "Ajv 2020 + OpenAPI 3.1 schema (2021-04-15)", errors };
}

/** Checks the bundle against the 2020-12 meta-schema and compiles every definition in Ajv strict mode. */
export function validateJsonSchemaBundle(bundle: JsonSchemaBundle): ArtifactCheck {
  const errors: string[] = [];
  const ajv = new Ajv2020({ allErrors: true, strict: true, ownProperties: true });
  addFormats(ajv);
  if (!ajv.validateSchema(bundle)) {
    for (const e of ajv.errors ?? []) errors.push(`${e.instancePath || "/"} ${e.message ?? "is invalid"}`);
  }
  if (errors.length === 0) {
    try {
      new RuntimeValidator(bundle).compileAll();
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  return { status: errors.length === 0 ? "passed" : "failed", validator: "Ajv 2020 meta-schema + strict compile", errors };
}
