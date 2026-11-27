"use client";

import Editor, { type Monaco, type OnMount } from "@monaco-editor/react";
import { useEffect, useRef } from "react";
import { compile, type Diagnostic } from "@/compiler";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { LANGUAGE_ID, monacoTheme, monoFontFamily, setupMonaco } from "./monaco-setup";
import { useDocumentTheme } from "./use-theme";

type EditorInstance = Parameters<OnMount>[0];

const LIVE_CHECK_DELAY_MS = 400;

function toMarkers(monaco: Monaco, diagnostics: Diagnostic[]) {
  return diagnostics
    .filter((d) => d.location)
    .map((d) => {
      const { start, end } = d.location!;
      const sameLine = end.line === start.line;
      return {
        severity: d.severity === "error" ? monaco.MarkerSeverity.Error : d.severity === "warning" ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Info,
        message: d.message,
        code: d.code,
        source: "apiforge",
        startLineNumber: start.line,
        startColumn: start.column,
        endLineNumber: end.line,
        // Zero-width ranges (e.g. at EOF) are widened by one column so the marker is visible.
        endColumn: sameLine && end.column <= start.column ? start.column + 1 : end.column,
      };
    });
}

interface ContractEditorProps {
  fileId: string;
  fileName: string;
  value: string;
  onChange(value: string): void;
  onSave(): void;
  onCompile(): void;
  /** Reports results of the debounced live check (lexer + parser + semantic only). */
  onLiveCheck?(diagnostics: Diagnostic[]): void;
}

/**
 * Monaco editor for APIForge contracts. Runs a debounced front-end-only
 * analysis (no code generation) to show squiggles while typing; full
 * compilation happens only on an explicit Compile action.
 */
export default function ContractEditor({ fileId, fileName, value, onChange, onSave, onCompile, onLiveCheck }: ContractEditorProps) {
  const theme = useDocumentTheme();
  const { registerEditor } = useWorkspace();
  const editorRef = useRef<EditorInstance | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handlers = useRef({ onSave, onCompile, onLiveCheck });
  useEffect(() => {
    handlers.current = { onSave, onCompile, onLiveCheck };
  });

  const runLiveCheck = (text: string) => {
    const monaco = monacoRef.current;
    const model = editorRef.current?.getModel();
    if (!monaco || !model) return;
    const result = compile(text, { analyzeOnly: true });
    monaco.editor.setModelMarkers(model, "apiforge", toMarkers(monaco, result.diagnostics));
    handlers.current.onLiveCheck?.(result.diagnostics);
  };

  const scheduleLiveCheck = (text: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => runLiveCheck(text), LIVE_CHECK_DELAY_MS);
  };

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Register the bridge for the file currently shown.
  useEffect(() => {
    registerEditor({
      fileId,
      getValue: () => editorRef.current?.getValue() ?? value,
      reveal: (loc) => {
        const ed = editorRef.current;
        if (!ed) return;
        ed.revealLineInCenter(loc.start.line);
        ed.setSelection({ startLineNumber: loc.start.line, startColumn: loc.start.column, endLineNumber: loc.end.line, endColumn: loc.end.column });
        ed.focus();
      },
    });
    return () => registerEditor(null);
    // value is read lazily through the ref; re-registering on every keystroke is unnecessary
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId, registerEditor]);

  // Re-run the live check when switching files.
  useEffect(() => {
    if (editorRef.current) scheduleLiveCheck(editorRef.current.getValue());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId]);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => handlers.current.onSave());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => handlers.current.onCompile());
    runLiveCheck(editor.getValue());
  };

  return (
    <Editor
      path={`file:///${fileId}/${fileName}`}
      language={LANGUAGE_ID}
      value={value}
      theme={monacoTheme(theme)}
      beforeMount={setupMonaco}
      onMount={handleMount}
      onChange={(v) => {
        const text = v ?? "";
        onChange(text);
        scheduleLiveCheck(text);
      }}
      loading={<EditorLoading />}
      options={{
        fontFamily: monoFontFamily(),
        fontSize: 13,
        lineHeight: 20,
        minimap: { enabled: false },
        bracketPairColorization: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 4,
        insertSpaces: true,
        renderLineHighlight: "line",
        padding: { top: 8, bottom: 8 },
        fixedOverflowWidgets: true,
        ariaLabel: `APIForge contract editor: ${fileName}`,
        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      }}
    />
  );
}

export function EditorLoading() {
  return <div className="flex h-full items-center justify-center text-xs text-muted-strong">Loading editor…</div>;
}
