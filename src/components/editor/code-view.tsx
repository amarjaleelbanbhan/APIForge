"use client";

import Editor from "@monaco-editor/react";
import { monacoTheme, monoFontFamily, setupMonaco } from "./monaco-setup";
import { useDocumentTheme } from "./use-theme";
import type { Monaco } from "@monaco-editor/react";

function configure(monaco: Monaco) {
  setupMonaco(monaco);
  // Generated artifacts are displayed, not type-checked here: silence language-service diagnostics.
  type TsDefaults = { setDiagnosticsOptions(o: Record<string, boolean>): void };
  const m = monaco as unknown as {
    languages?: { typescript?: { typescriptDefaults?: TsDefaults }; json?: { jsonDefaults?: { setDiagnosticsOptions(o: Record<string, unknown>): void } } };
    typescript?: { typescriptDefaults?: TsDefaults };
  };
  const ts = m.languages?.typescript?.typescriptDefaults ?? m.typescript?.typescriptDefaults;
  ts?.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: true });
  m.languages?.json?.jsonDefaults?.setDiagnosticsOptions({ validate: true, enableSchemaRequest: false, schemas: [] });
}

/** Read-only, syntax-highlighted viewer for generated artifacts and schemas. */
export default function CodeView({ path, language, value, label }: { path: string; language: string; value: string; label: string }) {
  const theme = useDocumentTheme();
  return (
    <Editor
      path={path}
      language={language}
      value={value}
      theme={monacoTheme(theme)}
      beforeMount={configure}
      loading={<pre className="h-full overflow-auto p-3 font-mono text-xs">{value}</pre>}
      options={{
        readOnly: true,
        domReadOnly: true,
        fontFamily: monoFontFamily(),
        fontSize: 12,
        lineHeight: 18,
        minimap: { enabled: false },
        bracketPairColorization: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        folding: true,
        renderLineHighlight: "none",
        padding: { top: 8, bottom: 8 },
        ariaLabel: label,
        wordWrap: "off",
        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      }}
    />
  );
}
