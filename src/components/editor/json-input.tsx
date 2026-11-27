"use client";

import Editor from "@monaco-editor/react";
import { monacoTheme, monoFontFamily, setupMonaco } from "./monaco-setup";
import { useDocumentTheme } from "./use-theme";

/** Editable JSON input used by the playground. */
export default function JsonInput({ path, value, onChange, label }: { path: string; value: string; onChange(v: string): void; label: string }) {
  const theme = useDocumentTheme();
  return (
    <Editor
      path={path}
      language="json"
      value={value}
      theme={monacoTheme(theme)}
      beforeMount={setupMonaco}
      onChange={(v) => onChange(v ?? "")}
      loading={<div className="p-3 text-xs text-muted-strong">Loading editor…</div>}
      options={{
        fontFamily: monoFontFamily(),
        fontSize: 13,
        lineHeight: 20,
        minimap: { enabled: false },
        bracketPairColorization: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 2,
        padding: { top: 8, bottom: 8 },
        ariaLabel: label,
        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      }}
    />
  );
}
