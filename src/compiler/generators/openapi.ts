import { stringify } from "yaml";
import type { IRDocument } from "../ir/types";
import { toJsonSchema, type JsonSchema } from "./json-schema";
import { collectNamedSchemas, schemaNames } from "./naming";

export const OPENAPI_VERSION = "3.1.0";

export type OpenApiDocument = {
  openapi: string;
  info: { title: string; version: string; description?: string };
  paths: Record<string, Record<string, JsonSchema>>;
  components: { schemas: Record<string, JsonSchema> };
};

const REF = "#/components/schemas/";

/** Generates an OpenAPI 3.1 document from IR. */
export function generateOpenApi(doc: IRDocument): OpenApiDocument {
  const schemas: Record<string, JsonSchema> = {};
  for (const named of collectNamedSchemas(doc)) {
    // Parameter objects are expressed inline as OpenAPI parameters, not as a component.
    if (named.role === "parameters") continue;
    schemas[named.name] = toJsonSchema(named.schema, REF);
  }

  const paths: OpenApiDocument["paths"] = {};
  for (const e of doc.endpoints) {
    const operation: JsonSchema = { operationId: e.name };
    if (e.description) operation.summary = e.description;

    if (e.parameters.length > 0) {
      operation.parameters = e.parameters.map((p) => {
        const param: JsonSchema = {
          name: p.name,
          in: p.in,
          required: p.required,
          schema: toJsonSchema({ ...p.schema, description: undefined }, REF),
        };
        if (p.schema.description) param.description = p.schema.description;
        return param;
      });
    }

    if (e.requestBody) {
      operation.requestBody = {
        required: true,
        content: { "application/json": { schema: { $ref: `${REF}${schemaNames.request(e)}` } } },
      };
    }

    const responses: Record<string, JsonSchema> = {};
    for (const r of e.responses) {
      const response: JsonSchema = { description: r.description };
      if (r.body) {
        response.content = { "application/json": { schema: { $ref: `${REF}${schemaNames.response(e, r.status)}` } } };
      }
      responses[String(r.status)] = response;
    }
    operation.responses = responses;

    paths[e.path] ??= {};
    paths[e.path][e.method] = operation;
  }

  return {
    openapi: OPENAPI_VERSION,
    info: {
      title: doc.api.name,
      version: doc.api.version,
      ...(doc.api.description ? { description: doc.api.description } : {}),
    },
    paths,
    components: { schemas },
  };
}

export function openApiToYaml(document: OpenApiDocument): string {
  return stringify(document, { lineWidth: 0, aliasDuplicateObjects: false });
}
