import type { SourceLocation } from "../diagnostics";

/**
 * Abstract syntax tree for the APIForge DSL.
 *
 * The AST mirrors the source faithfully: it keeps names as written, keeps
 * unresolved type references, and records every modifier with its location.
 * Validation (duplicates, type/constraint compatibility, references) is the
 * semantic analyser's job, not the parser's.
 */

export type PrimitiveTypeName = "STRING" | "INTEGER" | "NUMBER" | "BOOLEAN";

export interface Identifier {
  type: "Identifier";
  name: string;
  location: SourceLocation;
}

export interface StringLiteral {
  type: "StringLiteral";
  value: string;
  location: SourceLocation;
}

export interface NumberLiteral {
  type: "NumberLiteral";
  value: number;
  /** true when written without a fraction/exponent */
  isInteger: boolean;
  raw: string;
  location: SourceLocation;
}

export interface BooleanLiteral {
  type: "BooleanLiteral";
  value: boolean;
  location: SourceLocation;
}

export type Literal = StringLiteral | NumberLiteral | BooleanLiteral;

// ------------------------------------------------------------------ types

export interface PrimitiveTypeNode {
  type: "PrimitiveType";
  name: PrimitiveTypeName;
  location: SourceLocation;
}

/** Reference to a MODEL by name; resolved during semantic analysis. */
export interface TypeReferenceNode {
  type: "TypeReference";
  name: string;
  location: SourceLocation;
}

export interface ObjectTypeNode {
  type: "ObjectType";
  fields: FieldNode[];
  location: SourceLocation;
}

export interface ArrayTypeNode {
  type: "ArrayType";
  element: TypeNode;
  location: SourceLocation;
}

export type TypeNode = PrimitiveTypeNode | TypeReferenceNode | ObjectTypeNode | ArrayTypeNode;

// ------------------------------------------------------------ modifiers

export interface RequiredModifier {
  type: "Required";
  location: SourceLocation;
}
export interface OptionalModifier {
  type: "Optional";
  location: SourceLocation;
}
export interface EmailConstraint {
  type: "EmailConstraint";
  location: SourceLocation;
}
export interface RangeConstraint {
  type: "RangeConstraint";
  min: NumberLiteral;
  max: NumberLiteral;
  location: SourceLocation;
}
export interface LengthConstraint {
  type: "LengthConstraint";
  kind: "MIN_LENGTH" | "MAX_LENGTH";
  value: NumberLiteral;
  location: SourceLocation;
}
export interface ItemsConstraint {
  type: "ItemsConstraint";
  kind: "MIN_ITEMS" | "MAX_ITEMS";
  value: NumberLiteral;
  location: SourceLocation;
}
export interface EnumConstraint {
  type: "EnumConstraint";
  values: Literal[];
  location: SourceLocation;
}
export interface DescriptionModifier {
  type: "Description";
  text: StringLiteral;
  location: SourceLocation;
}

export type ConstraintNode =
  | EmailConstraint
  | RangeConstraint
  | LengthConstraint
  | ItemsConstraint
  | EnumConstraint;

export type ModifierNode = RequiredModifier | OptionalModifier | DescriptionModifier | ConstraintNode;

// ------------------------------------------------------------ declarations

export interface FieldNode {
  type: "Field";
  name: Identifier;
  dataType: TypeNode;
  modifiers: ModifierNode[];
  location: SourceLocation;
}

export interface ParameterNode {
  type: "Parameter";
  /** PARAM declares a path parameter, QUERY a query-string parameter */
  in: "path" | "query";
  name: Identifier;
  dataType: TypeNode;
  modifiers: ModifierNode[];
  location: SourceLocation;
}

export interface ResponseNode {
  type: "Response";
  status: NumberLiteral;
  description?: StringLiteral;
  /** Response body. `isArray` means the body is an array of the described object. */
  body?: { isArray: boolean; fields: FieldNode[]; location: SourceLocation };
  location: SourceLocation;
}

export interface MethodNode {
  type: "Method";
  /** Method name as written; validated by the semantic analyser. */
  value: Identifier;
  location: SourceLocation;
}

export interface PathNode {
  type: "Path";
  value: StringLiteral;
  location: SourceLocation;
}

export interface EndpointNode {
  type: "Endpoint";
  name: Identifier;
  method?: MethodNode;
  path?: PathNode;
  description?: StringLiteral;
  parameters: ParameterNode[];
  fields: FieldNode[];
  responses: ResponseNode[];
  location: SourceLocation;
}

export interface ModelNode {
  type: "Model";
  name: Identifier;
  description?: StringLiteral;
  fields: FieldNode[];
  location: SourceLocation;
}

export interface ApiNode {
  type: "Api";
  name: Identifier;
  version: StringLiteral;
  description?: StringLiteral;
  location: SourceLocation;
}

export interface ProgramNode {
  type: "Program";
  /** Absent only when the source has no (parsable) API declaration. */
  api?: ApiNode;
  models: ModelNode[];
  endpoints: EndpointNode[];
  location: SourceLocation;
}

export type AstNode =
  | ProgramNode
  | ApiNode
  | ModelNode
  | EndpointNode
  | MethodNode
  | PathNode
  | ParameterNode
  | FieldNode
  | ResponseNode
  | TypeNode
  | ModifierNode
  | Identifier
  | Literal;
