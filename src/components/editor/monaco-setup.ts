import type { Monaco } from "@monaco-editor/react";
import { loader } from "@monaco-editor/react";
import { KEYWORDS } from "@/compiler/lexer/tokens";
import { HTTP_METHODS } from "@/compiler/semantic/analyzer";

/** Monaco is served from this app's origin (copied by scripts/copy-monaco.mjs), never a CDN. */
loader.config({ paths: { vs: "/monaco/vs" } });

export const LANGUAGE_ID = "apiforge";

const DECLARATIONS = ["API", "ENDPOINT", "MODEL"];
const STATEMENTS = ["VERSION", "DESCRIPTION", "METHOD", "PATH", "PARAM", "QUERY", "FIELD", "RESPONSE"];
const TYPES = ["STRING", "INTEGER", "NUMBER", "BOOLEAN", "OBJECT", "ARRAY", "OF"];
const MODIFIERS = KEYWORDS.filter((k) => !DECLARATIONS.includes(k) && !STATEMENTS.includes(k) && !TYPES.includes(k));

let registered = false;

/** Registers the APIForge language (Monarch tokenizer, brackets, comments, keyword completion) and themes. */
export function setupMonaco(monaco: Monaco): void {
  if (registered) return;
  registered = true;

  monaco.languages.register({ id: LANGUAGE_ID, extensions: [".apif"], aliases: ["APIForge"] });

  monaco.languages.setMonarchTokensProvider(LANGUAGE_ID, {
    declarations: DECLARATIONS,
    statements: STATEMENTS,
    types: TYPES,
    modifiers: MODIFIERS,
    methods: [...HTTP_METHODS],
    tokenizer: {
      root: [
        [/\/\/.*$/, "comment"],
        [/"/, { token: "string.quote", next: "@string" }],
        [/-?\d+(\.\d+)?([eE][+-]?\d+)?/, "number"],
        [
          /[A-Za-z_][A-Za-z0-9_]*/,
          {
            cases: {
              "@declarations": "keyword.declaration",
              "@statements": "keyword",
              "@types": "type",
              "@modifiers": "keyword.modifier",
              "@methods": "constant",
              "@default": "identifier",
            },
          },
        ],
        [/[{}[\]]/, "@brackets"],
        [/,/, "delimiter"],
        [/\s+/, "white"],
        [/./, "invalid"],
      ],
      string: [
        [/\{[A-Za-z_][A-Za-z0-9_]*\}/, "string.placeholder"],
        [/[^\\"{]+/, "string"],
        [/\\["\\/ntr]/, "string.escape"],
        [/\\./, "string.escape.invalid"],
        [/\{/, "string"],
        [/"/, { token: "string.quote", next: "@pop" }],
        [/$/, { token: "string.invalid", next: "@pop" }],
      ],
    },
  } as Parameters<Monaco["languages"]["setMonarchTokensProvider"]>[1]);

  monaco.languages.setLanguageConfiguration(LANGUAGE_ID, {
    comments: { lineComment: "//" },
    brackets: [
      ["{", "}"],
      ["[", "]"],
    ],
    autoClosingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: '"', close: '"', notIn: ["string"] },
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: '"', close: '"' },
    ],
    indentationRules: { increaseIndentPattern: /\{[^}"]*$/, decreaseIndentPattern: /^\s*\}/ },
  });

  // Deterministic keyword completion from the language's own keyword table.
  monaco.languages.registerCompletionItemProvider(LANGUAGE_ID, {
    provideCompletionItems(model: { getWordUntilPosition(p: { lineNumber: number; column: number }): { startColumn: number; endColumn: number } }, position: { lineNumber: number; column: number }) {
      const word = model.getWordUntilPosition(position);
      const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
      const kind = monaco.languages.CompletionItemKind;
      return {
        suggestions: [
          ...KEYWORDS.map((k) => ({ label: k, kind: kind.Keyword, insertText: k, range })),
          ...HTTP_METHODS.map((m) => ({ label: m, kind: kind.EnumMember, insertText: m, range })),
        ],
      };
    },
  });

  const rules = (dark: boolean) => [
    { token: "comment", foreground: dark ? "8A9289" : "687066", fontStyle: "italic" },
    { token: "keyword.declaration", foreground: dark ? "D18467" : "B65D3F", fontStyle: "bold" },
    { token: "keyword", foreground: dark ? "D18467" : "9C4A2F" },
    { token: "keyword.modifier", foreground: dark ? "C9A36A" : "8A6420" },
    { token: "type", foreground: dark ? "8FB8C9" : "2F6A80" },
    { token: "constant", foreground: dark ? "72B58C" : "287A55", fontStyle: "bold" },
    { token: "string", foreground: dark ? "A9C79A" : "4E7A2E" },
    { token: "string.quote", foreground: dark ? "A9C79A" : "4E7A2E" },
    { token: "string.placeholder", foreground: dark ? "E8EAE5" : "202925", fontStyle: "bold" },
    { token: "string.escape", foreground: dark ? "D6AB65" : "A97928" },
    { token: "string.invalid", foreground: dark ? "E17B78" : "C34545" },
    { token: "string.escape.invalid", foreground: dark ? "E17B78" : "C34545" },
    { token: "number", foreground: dark ? "D6AB65" : "8A5A12" },
    { token: "invalid", foreground: dark ? "E17B78" : "C34545" },
    { token: "identifier", foreground: dark ? "E8EAE5" : "202925" },
    // JSON / YAML / TypeScript tokens used by the artifact viewers
    { token: "string.key.json", foreground: dark ? "8FB8C9" : "2F6A80" },
    { token: "string.value.json", foreground: dark ? "A9C79A" : "4E7A2E" },
    { token: "number.json", foreground: dark ? "D6AB65" : "8A5A12" },
    { token: "keyword.json", foreground: dark ? "D18467" : "9C4A2F" },
    { token: "type.yaml", foreground: dark ? "8FB8C9" : "2F6A80" },
    { token: "string.yaml", foreground: dark ? "A9C79A" : "4E7A2E" },
    { token: "keyword.ts", foreground: dark ? "D18467" : "9C4A2F" },
    { token: "type.identifier.ts", foreground: dark ? "8FB8C9" : "2F6A80" },
    { token: "string.ts", foreground: dark ? "A9C79A" : "4E7A2E" },
    { token: "comment.doc.ts", foreground: dark ? "8A9289" : "687066" },
  ];

  monaco.editor.defineTheme("apiforge-light", {
    base: "vs",
    inherit: true,
    rules: rules(false),
    colors: {
      "editor.background": "#FFFFFF",
      "editor.foreground": "#202925",
      "editorLineNumber.foreground": "#687066",
      "editorLineNumber.activeForeground": "#202925",
      "editor.lineHighlightBackground": "#F3F2EE",
      "editor.selectionBackground": "#B65D3F33",
      "editorCursor.foreground": "#B65D3F",
      "editorIndentGuide.background1": "#EAE9E3",
      "editorGutter.background": "#FFFFFF",
      "editorWidget.background": "#FFFFFF",
      "editorWidget.border": "#D9D8D1",
      "editorError.foreground": "#C34545",
      "editorWarning.foreground": "#A97928",
    },
  });
  monaco.editor.defineTheme("apiforge-dark", {
    base: "vs-dark",
    inherit: true,
    rules: rules(true),
    colors: {
      "editor.background": "#222724",
      "editor.foreground": "#E8EAE5",
      "editorLineNumber.foreground": "#8A9289",
      "editorLineNumber.activeForeground": "#E8EAE5",
      "editor.lineHighlightBackground": "#292F2B",
      "editor.selectionBackground": "#D1846740",
      "editorCursor.foreground": "#D18467",
      "editorIndentGuide.background1": "#39413B",
      "editorGutter.background": "#222724",
      "editorWidget.background": "#292F2B",
      "editorWidget.border": "#39413B",
      "editorError.foreground": "#E17B78",
      "editorWarning.foreground": "#D6AB65",
    },
  });
}

export function monacoTheme(theme: "light" | "dark"): string {
  return theme === "dark" ? "apiforge-dark" : "apiforge-light";
}

/** Resolved font family of IBM Plex Mono as loaded by next/font. */
export function monoFontFamily(): string {
  if (typeof document === "undefined") return "monospace";
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-plex-mono").trim();
  return v ? `${v}, ui-monospace, monospace` : "ui-monospace, monospace";
}
