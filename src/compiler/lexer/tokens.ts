export const KEYWORDS = [
  "API",
  "VERSION",
  "DESCRIPTION",
  "ENDPOINT",
  "MODEL",
  "METHOD",
  "PATH",
  "PARAM",
  "QUERY",
  "FIELD",
  "RESPONSE",
  "STRING",
  "INTEGER",
  "NUMBER",
  "BOOLEAN",
  "OBJECT",
  "ARRAY",
  "OF",
  "REQUIRED",
  "OPTIONAL",
  "EMAIL",
  "RANGE",
  "TO",
  "MIN_LENGTH",
  "MAX_LENGTH",
  "MIN_ITEMS",
  "MAX_ITEMS",
  "ENUM",
] as const;

export type Keyword = (typeof KEYWORDS)[number];

const KEYWORD_SET: ReadonlySet<string> = new Set(KEYWORDS);

export function isKeyword(text: string): text is Keyword {
  return KEYWORD_SET.has(text);
}

export type TokenType =
  | "KEYWORD"
  | "IDENTIFIER"
  | "STRING"
  | "INTEGER"
  | "NUMBER"
  | "LBRACE"
  | "RBRACE"
  | "LBRACKET"
  | "RBRACKET"
  | "COMMA"
  | "EOF";

export const TOKEN_TYPES: readonly TokenType[] = [
  "KEYWORD",
  "IDENTIFIER",
  "STRING",
  "INTEGER",
  "NUMBER",
  "LBRACE",
  "RBRACE",
  "LBRACKET",
  "RBRACKET",
  "COMMA",
  "EOF",
];

export interface Token {
  type: TokenType;
  /** Exact source text of the token (strings include their quotes). */
  lexeme: string;
  /** 1-based line of the first character */
  line: number;
  /** 1-based column of the first character */
  column: number;
  /** 0-based offset of the first character */
  start: number;
  /** 0-based exclusive end offset */
  end: number;
  /** 1-based line / column of the exclusive end position */
  endLine: number;
  endColumn: number;
  /** Decoded value for STRING / INTEGER / NUMBER tokens. */
  value?: string | number;
}

export interface Comment {
  text: string;
  line: number;
  column: number;
  start: number;
  end: number;
}
