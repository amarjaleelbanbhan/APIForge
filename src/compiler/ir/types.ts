/**
 * Intermediate representation.
 *
 * The IR is a normalised, syntax-independent description of the API contract.
 * It contains only validated information: it is built exclusively from an AST
 * that passed semantic analysis without errors. Every generator consumes IR
 * and nothing else.
 */

export type IRHttpMethod = "get" | "post" | "put" | "patch" | "delete" | "head" | "options";

export interface IRStringSchema {
  kind: "string";
  format?: "email";
  minLength?: number;
  maxLength?: number;
  enum?: string[];
  description?: string;
}

export interface IRNumericSchema {
  kind: "integer" | "number";
  minimum?: number;
  maximum?: number;
  enum?: number[];
  description?: string;
}

export interface IRBooleanSchema {
  kind: "boolean";
  description?: string;
}

export interface IRProperty {
  name: string;
  required: boolean;
  schema: IRSchema;
}

export interface IRObjectSchema {
  kind: "object";
  properties: IRProperty[];
  description?: string;
}

export interface IRArraySchema {
  kind: "array";
  items: IRSchema;
  minItems?: number;
  maxItems?: number;
  description?: string;
}

/** Reference to a named model in IRDocument.models. */
export interface IRRefSchema {
  kind: "ref";
  model: string;
  description?: string;
}

export type IRSchema =
  | IRStringSchema
  | IRNumericSchema
  | IRBooleanSchema
  | IRObjectSchema
  | IRArraySchema
  | IRRefSchema;

export type IRPrimitiveSchema = IRStringSchema | IRNumericSchema | IRBooleanSchema;

export interface IRParameter {
  name: string;
  in: "path" | "query";
  required: boolean;
  schema: IRPrimitiveSchema;
}

export interface IRResponse {
  status: number;
  description: string;
  body?: IRSchema;
}

export interface IREndpoint {
  /** Endpoint name, used as the OpenAPI operationId. */
  name: string;
  method: IRHttpMethod;
  path: string;
  description?: string;
  parameters: IRParameter[];
  /** Request body schema (always an object) when the endpoint declares FIELDs. */
  requestBody?: IRObjectSchema;
  responses: IRResponse[];
}

export interface IRModel {
  name: string;
  description?: string;
  schema: IRObjectSchema;
}

export interface IRDocument {
  irVersion: 1;
  api: {
    name: string;
    version: string;
    description?: string;
  };
  models: IRModel[];
  endpoints: IREndpoint[];
}
