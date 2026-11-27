import type { IRDocument, IRSchema } from "../ir/types";
import { collectNamedSchemas, schemaBundleId } from "./naming";

export type JsonSchema = { [key: string]: unknown };

export const JSON_SCHEMA_DIALECT = "https://json-schema.org/draft/2020-12/schema";

/**
 * Lowers an IR schema to a JSON Schema (2020-12) object. Used by both the
 * JSON Schema and the OpenAPI 3.1 generators — OpenAPI 3.1 schema objects are
 * JSON Schema 2020-12, only the $ref prefix differs.
 *
 * Objects are closed (`additionalProperties: false`): a contract lists every
 * field, so an unknown field is a contract violation.
 */
export function toJsonSchema(schema: IRSchema, refPrefix: string): JsonSchema {
  const out: JsonSchema = {};
  if (schema.description) out.description = schema.description;
  switch (schema.kind) {
    case "string":
      out.type = "string";
      if (schema.format) out.format = schema.format;
      if (schema.minLength !== undefined) out.minLength = schema.minLength;
      if (schema.maxLength !== undefined) out.maxLength = schema.maxLength;
      if (schema.enum) out.enum = [...schema.enum];
      return out;
    case "integer":
    case "number":
      out.type = schema.kind;
      if (schema.minimum !== undefined) out.minimum = schema.minimum;
      if (schema.maximum !== undefined) out.maximum = schema.maximum;
      if (schema.enum) out.enum = [...schema.enum];
      return out;
    case "boolean":
      out.type = "boolean";
      return out;
    case "array":
      out.type = "array";
      out.items = toJsonSchema(schema.items, refPrefix);
      if (schema.minItems !== undefined) out.minItems = schema.minItems;
      if (schema.maxItems !== undefined) out.maxItems = schema.maxItems;
      return out;
    case "ref":
      return { $ref: `${refPrefix}${schema.model}`, ...out };
    case "object": {
      out.type = "object";
      const properties: Record<string, JsonSchema> = {};
      for (const p of schema.properties) properties[p.name] = toJsonSchema(p.schema, refPrefix);
      out.properties = properties;
      const required = schema.properties.filter((p) => p.required).map((p) => p.name);
      if (required.length > 0) out.required = required;
      out.additionalProperties = false;
      return out;
    }
  }
}

export interface JsonSchemaBundle {
  $schema: string;
  $id: string;
  title: string;
  description?: string;
  $defs: Record<string, JsonSchema>;
}

/** One self-contained 2020-12 document; every schema lives under $defs. */
export function generateJsonSchema(doc: IRDocument): JsonSchemaBundle {
  const defs: Record<string, JsonSchema> = {};
  for (const named of collectNamedSchemas(doc)) {
    defs[named.name] = toJsonSchema(named.schema, "#/$defs/");
  }
  return {
    $schema: JSON_SCHEMA_DIALECT,
    $id: schemaBundleId(doc),
    title: `${doc.api.name} ${doc.api.version} schemas`,
    ...(doc.api.description ? { description: doc.api.description } : {}),
    $defs: defs,
  };
}
