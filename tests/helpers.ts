import type { Diagnostic } from "@/compiler/diagnostics";
import { tokenize } from "@/compiler/lexer/lexer";
import { parse } from "@/compiler/parser/parser";

export const API = 'API Test VERSION "1.0.0"\n';

/** Wraps endpoint body lines into a complete contract. */
export function endpoint(body: string, name = "Op"): string {
  return `${API}ENDPOINT ${name} {\n${body}\n}\n`;
}

export function parseSource(source: string) {
  const lex = tokenize(source);
  return { lex, ...parse(lex.tokens) };
}

export function codes(diagnostics: Diagnostic[]): string[] {
  return diagnostics.map((d) => d.code);
}
