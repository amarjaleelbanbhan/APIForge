import type { FieldNode, ModifierNode, ProgramNode, TypeNode } from "../ast/nodes";
import { collectModifierFacts } from "../semantic/analyzer";
import type {
  IRDocument,
  IREndpoint,
  IRHttpMethod,
  IRObjectSchema,
  IRParameter,
  IRPrimitiveSchema,
  IRResponse,
  IRSchema,
} from "./types";

/** Standard reason phrases used when a RESPONSE has no DESCRIPTION. */
export const STATUS_TEXT: Record<number, string> = {
  100: "Continue",
  101: "Switching Protocols",
  200: "OK",
  201: "Created",
  202: "Accepted",
  203: "Non-Authoritative Information",
  204: "No Content",
  205: "Reset Content",
  206: "Partial Content",
  300: "Multiple Choices",
  301: "Moved Permanently",
  302: "Found",
  303: "See Other",
  304: "Not Modified",
  307: "Temporary Redirect",
  308: "Permanent Redirect",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  406: "Not Acceptable",
  409: "Conflict",
  410: "Gone",
  412: "Precondition Failed",
  413: "Content Too Large",
  415: "Unsupported Media Type",
  422: "Unprocessable Content",
  429: "Too Many Requests",
  500: "Internal Server Error",
  501: "Not Implemented",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
};

export class IRBuildError extends Error {}

/**
 * Lowers a semantically valid AST to IR.
 *
 * Precondition: semantic analysis reported no errors. The builder still
 * defends against impossible states by throwing IRBuildError, which the
 * pipeline converts into a diagnostic instead of crashing.
 */
export function buildIR(program: ProgramNode): IRDocument {
  if (!program.api) throw new IRBuildError("Cannot build IR without an API declaration");

  return {
    irVersion: 1,
    api: {
      name: program.api.name.name,
      version: program.api.version.value,
      ...(program.api.description ? { description: program.api.description.value } : {}),
    },
    models: program.models.map((m) => ({
      name: m.name.name,
      ...(m.description ? { description: m.description.value } : {}),
      schema: lowerObject(m.fields),
    })),
    endpoints: program.endpoints.map(lowerEndpoint),
  };
}

function lowerEndpoint(e: ProgramNode["endpoints"][number]): IREndpoint {
  if (!e.method || !e.path) throw new IRBuildError(`Endpoint ${e.name.name} is incomplete`);

  const parameters: IRParameter[] = e.parameters.map((p) => {
    const facts = collectModifierFacts(p.modifiers);
    const schema = lowerType(p.dataType, p.modifiers);
    if (schema.kind !== "string" && schema.kind !== "integer" && schema.kind !== "number" && schema.kind !== "boolean") {
      throw new IRBuildError(`Parameter ${p.name.name} is not primitive`);
    }
    return {
      name: p.name.name,
      in: p.in,
      // Path parameters are always required; query parameters only when marked REQUIRED.
      required: p.in === "path" ? true : facts.required,
      schema: schema as IRPrimitiveSchema,
    };
  });

  const responses: IRResponse[] = [...e.responses]
    .sort((a, b) => a.status.value - b.status.value)
    .map((r) => {
      const status = r.status.value;
      const response: IRResponse = {
        status,
        description: r.description?.value ?? STATUS_TEXT[status] ?? `Status ${status}`,
      };
      if (r.body) {
        const obj = lowerObject(r.body.fields);
        response.body = r.body.isArray ? { kind: "array", items: obj } : obj;
      }
      return response;
    });

  return {
    name: e.name.name,
    method: e.method.value.name.toLowerCase() as IRHttpMethod,
    path: e.path.value.value,
    ...(e.description ? { description: e.description.value } : {}),
    parameters,
    ...(e.fields.length > 0 ? { requestBody: lowerObject(e.fields) } : {}),
    responses,
  };
}

function lowerObject(fields: readonly FieldNode[]): IRObjectSchema {
  return {
    kind: "object",
    properties: fields.map((f) => ({
      name: f.name.name,
      required: collectModifierFacts(f.modifiers).required,
      schema: lowerType(f.dataType, f.modifiers),
    })),
  };
}

/**
 * Converts a type plus its modifiers into an IR schema. Array-level modifiers
 * (MIN_ITEMS/MAX_ITEMS, DESCRIPTION) stay on the array; value constraints are
 * pushed down to the element schema — matching the semantic rules.
 */
function lowerType(type: TypeNode, modifiers: readonly ModifierNode[]): IRSchema {
  const facts = collectModifierFacts(modifiers);
  const description = facts.description;

  if (type.type === "ArrayType") {
    const elementModifiers = modifiers.filter(
      (m) => m.type !== "ItemsConstraint" && m.type !== "Description" && m.type !== "Required" && m.type !== "Optional",
    );
    const schema: IRSchema = { kind: "array", items: lowerType(type.element, elementModifiers) };
    for (const c of facts.constraints) {
      if (c.type === "ItemsConstraint") {
        if (c.kind === "MIN_ITEMS") schema.minItems = c.value.value;
        else schema.maxItems = c.value.value;
      }
    }
    if (description) schema.description = description;
    return schema;
  }

  if (type.type === "ObjectType") {
    const schema = lowerObject(type.fields);
    if (description) schema.description = description;
    return schema;
  }

  if (type.type === "TypeReference") {
    return { kind: "ref", model: type.name, ...(description ? { description } : {}) };
  }

  switch (type.name) {
    case "STRING": {
      const s: IRPrimitiveSchema = { kind: "string" };
      for (const c of facts.constraints) {
        if (c.type === "EmailConstraint") s.format = "email";
        else if (c.type === "LengthConstraint") {
          if (c.kind === "MIN_LENGTH") s.minLength = c.value.value;
          else s.maxLength = c.value.value;
        } else if (c.type === "EnumConstraint") s.enum = c.values.map((v) => String(v.value));
      }
      if (description) s.description = description;
      return s;
    }
    case "INTEGER":
    case "NUMBER": {
      const s: IRPrimitiveSchema = { kind: type.name === "INTEGER" ? "integer" : "number" };
      for (const c of facts.constraints) {
        if (c.type === "RangeConstraint") {
          s.minimum = c.min.value;
          s.maximum = c.max.value;
        } else if (c.type === "EnumConstraint") s.enum = c.values.map((v) => Number(v.value));
      }
      if (description) s.description = description;
      return s;
    }
    case "BOOLEAN":
      return { kind: "boolean", ...(description ? { description } : {}) };
  }
}
