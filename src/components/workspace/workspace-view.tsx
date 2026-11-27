"use client";

import { ChevronDown, ChevronUp, Loader2, PanelRight, Play, Save } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { countBySeverity, type Diagnostic, type SourceLocation } from "@/compiler";
import { ArtifactViewer, type ArtifactTab } from "@/components/artifacts/artifact-viewer";
import { AstViewer } from "@/components/compiler/ast-viewer";
import { HistoryPanel } from "@/components/compiler/history-panel";
import { IrInspector } from "@/components/compiler/ir-inspector";
import { PipelineStatus } from "@/components/compiler/pipeline-status";
import { SemanticPanel } from "@/components/compiler/semantic-panel";
import { TokenInspector } from "@/components/compiler/token-inspector";
import { DiagnosticsPanel } from "@/components/diagnostics/diagnostics-panel";
import { ContractEditor } from "@/components/editor/lazy";
import { AppShell } from "@/components/layout/app-shell";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button, IconButton } from "@/components/ui/button";
import { EmptyState, Kbd, Status } from "@/components/ui/misc";
import { Splitter } from "@/components/ui/splitter";
import { Tabs } from "@/components/ui/tabs";
import { isBoolean, isNumber, usePersistentState } from "@/lib/utilities/use-persistent-state";

type BottomTab = "problems" | "pipeline" | "tokens" | "ast" | "ir" | "semantic" | "history";
type MobileView = "editor" | "output" | "problems";

export function WorkspaceView() {
  const ws = useWorkspace();
  const { activeFile, activeCompilation: result, activeStale: stale, compiling, hydrated } = ws;

  const [bottomTab, setBottomTab] = useState<BottomTab>("problems");
  const [artifactTab, setArtifactTab] = useState<ArtifactTab>("openapi");
  const [mobileView, setMobileView] = useState<MobileView>("editor");
  const [bottomHeight, setBottomHeight] = usePersistentState("apiforge.layout.bottomHeight", 260, isNumber);
  const [rightWidth, setRightWidth] = usePersistentState("apiforge.layout.rightWidth", 520, isNumber);
  const [bottomCollapsed, setBottomCollapsed] = usePersistentState("apiforge.layout.bottomCollapsed", false, isBoolean);
  const [rightCollapsed, setRightCollapsed] = usePersistentState("apiforge.layout.rightCollapsed", false, isBoolean);
  const [live, setLive] = useState<{ fileId: string; errors: number; warnings: number } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const uid = useId();
  const panelIds = { editor: `${uid}-editor`, output: `${uid}-output`, problems: `${uid}-problems`, bottom: `${uid}-bottom` };

  const source = activeFile ? ws.getSource(activeFile.id) : "";
  const dirty = activeFile ? ws.isDirty(activeFile.id) : false;
  const savedAt = activeFile ? ws.lastSavedAt[activeFile.id] : undefined;

  const save = useCallback(() => {
    if (!activeFile) return;
    const r = ws.saveFile(activeFile.id);
    if (!r.ok) ws.notify("error", `Save failed: ${r.error}`);
  }, [activeFile, ws]);

  const runCompile = useCallback(async () => {
    const r = await ws.compileActive();
    if (!r) return;
    const c = countBySeverity(r.diagnostics);
    setAnnouncement(
      r.success
        ? `Compilation succeeded in ${r.totalMs.toFixed(1)} milliseconds with ${c.warnings} warning${c.warnings === 1 ? "" : "s"}.`
        : `Compilation failed with ${c.errors} error${c.errors === 1 ? "" : "s"} and ${c.warnings} warning${c.warnings === 1 ? "" : "s"}.`,
    );
    if (!r.success) {
      setBottomTab("problems");
      setBottomCollapsed(false);
    }
  }, [ws, setBottomCollapsed]);

  // Shortcuts when focus is outside Monaco (Monaco registers its own).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if ((e.target as HTMLElement | null)?.closest?.(".monaco-editor")) return;
      if (e.key === "s") {
        e.preventDefault();
        save();
      } else if (e.key === "Enter") {
        e.preventDefault();
        void runCompile();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, runCompile]);

  const reveal = useCallback(
    (loc: SourceLocation) => {
      setMobileView("editor");
      requestAnimationFrame(() => ws.revealLocation(loc));
    },
    [ws],
  );

  const counts = result ? countBySeverity(result.diagnostics) : null;
  const liveForFile = live && activeFile && live.fileId === activeFile.id ? live : null;

  const toolbar = activeFile && (
    <>
      <span className="hidden min-w-0 items-center gap-1.5 text-xs sm:flex" aria-live="polite">
        {dirty ? (
          <span className="flex items-center gap-1 text-muted-strong" data-testid="save-state">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
            Unsaved changes
          </span>
        ) : ws.storage.state === "unavailable" ? (
          <span className="text-error-ink" data-testid="save-state" title={ws.storage.message}>
            In memory only — not persisted
          </span>
        ) : (
          <span className="text-muted-strong" data-testid="save-state">
            Saved{savedAt ? ` ${new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
          </span>
        )}
      </span>
      <Button size="sm" icon={<Save size={14} strokeWidth={1.75} />} onClick={save} disabled={!dirty} title="Save (Ctrl/⌘ + S)">
        Save
      </Button>
      <Button size="sm" variant="primary" icon={compiling ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} strokeWidth={2} />} onClick={runCompile} disabled={compiling} data-testid="compile-button" title="Compile (Ctrl/⌘ + Enter)">
        {compiling ? "Compiling" : "Compile"}
      </Button>
      <span className="hidden lg:inline">
        <IconButton label={rightCollapsed ? "Show artifacts panel" : "Hide artifacts panel"} pressed={!rightCollapsed} onClick={() => setRightCollapsed((c) => !c)}>
          <PanelRight size={16} strokeWidth={1.75} />
        </IconButton>
      </span>
    </>
  );

  const bottomTabs = [
    { id: "problems" as const, label: "Problems", badge: counts ? counts.errors + counts.warnings : undefined },
    { id: "pipeline" as const, label: "Pipeline" },
    { id: "tokens" as const, label: "Tokens", badge: result?.tokens.length },
    { id: "ast" as const, label: "AST" },
    { id: "ir" as const, label: "IR" },
    { id: "semantic" as const, label: "Semantic" },
    { id: "history" as const, label: "History", badge: ws.history.length || undefined },
  ];

  return (
    <AppShell title="Workspace" toolbar={toolbar}>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {!hydrated ? (
        <EmptyState title="Loading workspace…" />
      ) : !activeFile ? (
        <EmptyState
          title="No contract open"
          action={
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => ws.createFile("contract.apif")}>
                New contract
              </Button>
              <Button onClick={() => ws.addSample("students")}>Open student sample</Button>
            </div>
          }
        >
          Create a contract file or add a sample to start.
        </EmptyState>
      ) : (
        <>
          {/* View switcher for screens narrower than 1024px */}
          <div role="tablist" aria-label="Workspace view" className="flex shrink-0 border-b border-line bg-surface lg:hidden">
            {(
              [
                ["editor", "Editor"],
                ["output", "Artifacts"],
                ["problems", counts ? `Problems (${counts.errors + counts.warnings})` : "Problems"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={mobileView === id}
                aria-controls={panelIds[id]}
                onClick={() => setMobileView(id)}
                className={`relative flex-1 py-2 text-xs font-medium ${mobileView === id ? "text-fg" : "text-muted-strong"}`}
              >
                {label}
                {mobileView === id && <span aria-hidden className="absolute inset-x-3 bottom-[-1px] h-[2px] bg-accent" />}
              </button>
            ))}
          </div>

          <div className="flex min-h-0 flex-1">
            <section aria-label="Editor and compiler output" className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div id={panelIds.editor} data-panel="editor" data-active={mobileView === "editor"} className="flex min-h-0 flex-1 flex-col bg-surface">
                <div className="flex h-8 shrink-0 items-center gap-2 border-b border-line px-3 text-xs">
                  <span className="font-mono text-fg" data-testid="active-file-name">
                    {activeFile.name}
                  </span>
                  {dirty && (
                    <span className="flex items-center gap-1 text-muted-strong">
                      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
                      modified
                    </span>
                  )}
                  <span className="ml-auto flex items-center gap-3 text-muted-strong">
                    {liveForFile && (
                      <span title="Live check: lexer, parser and semantic analysis run 400 ms after you stop typing" data-testid="live-check">
                        Live check: {liveForFile.errors} error{liveForFile.errors === 1 ? "" : "s"}, {liveForFile.warnings} warning{liveForFile.warnings === 1 ? "" : "s"}
                      </span>
                    )}
                    <span className="hidden md:inline">
                      <Kbd>Ctrl/⌘ S</Kbd> save · <Kbd>Ctrl/⌘ ↵</Kbd> compile
                    </span>
                  </span>
                </div>
                <div className="min-h-0 flex-1" data-testid="editor-container">
                  <ContractEditor
                    key={activeFile.id}
                    fileId={activeFile.id}
                    fileName={activeFile.name}
                    value={source}
                    onChange={(v) => ws.updateDraft(activeFile.id, v)}
                    onSave={save}
                    onCompile={runCompile}
                    onLiveCheck={(d: Diagnostic[]) => {
                      const c = countBySeverity(d);
                      setLive({ fileId: activeFile.id, errors: c.errors, warnings: c.warnings });
                    }}
                  />
                </div>
              </div>

              {!bottomCollapsed && (
                <div className="hidden lg:block">
                  <Splitter orientation="horizontal" value={bottomHeight} min={120} max={720} direction={-1} onChange={setBottomHeight} label="Resize compiler output panel" />
                </div>
              )}

              <div
                id={panelIds.problems}
                data-panel="problems"
                data-active={mobileView === "problems"}
                className={`flex min-h-0 flex-col bg-surface max-lg:flex-1 ${bottomCollapsed ? "" : "lg:h-[var(--panel-h)]"}`}
                style={{ "--panel-h": `${bottomHeight}px` } as React.CSSProperties}
              >
                <Tabs
                  label="Compiler output"
                  panelId={!bottomCollapsed || mobileView === "problems" ? panelIds.bottom : undefined}
                  items={bottomTabs}
                  value={bottomTab}
                  onChange={(t) => {
                    setBottomTab(t);
                    setBottomCollapsed(false);
                  }}
                  actions={
                    <>
                      {result && (
                        <span className="hidden items-center sm:flex" data-testid="compile-status">
                          {stale ? (
                            <Status kind="stale">Outdated</Status>
                          ) : (
                            <Status kind={result.success ? (counts!.warnings ? "warning" : "passed") : "failed"}>{result.success ? "Compiled" : "Failed"}</Status>
                          )}
                        </span>
                      )}
                      <span className="hidden lg:inline">
                        <IconButton label={bottomCollapsed ? "Expand compiler output" : "Collapse compiler output"} onClick={() => setBottomCollapsed((c) => !c)}>
                          {bottomCollapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </IconButton>
                      </span>
                    </>
                  }
                />
                {(!bottomCollapsed || mobileView === "problems") && (
                  <div id={panelIds.bottom} className="min-h-0 flex-1" role="tabpanel" aria-label={bottomTabs.find((t) => t.id === bottomTab)!.label}>
                    {bottomTab === "problems" && <DiagnosticsPanel diagnostics={result?.diagnostics ?? null} stale={stale} onReveal={(d) => d.location && reveal(d.location)} />}
                    {bottomTab === "pipeline" && (
                      // Focusable so keyboard users can scroll the region (it contains no controls).
                      <div className="h-full overflow-auto" tabIndex={0} aria-label="Pipeline stages">
                        <PipelineStatus result={result} />
                      </div>
                    )}
                    {bottomTab === "tokens" && (
                      <TokenInspector
                        tokens={result?.tokens ?? null}
                        onReveal={(t) =>
                          reveal({ start: { line: t.line, column: t.column, offset: t.start }, end: { line: t.endLine, column: t.endColumn, offset: t.end } })
                        }
                      />
                    )}
                    {bottomTab === "ast" && <AstViewer result={result} onReveal={reveal} />}
                    {bottomTab === "ir" && <IrInspector result={result} />}
                    {bottomTab === "semantic" && <SemanticPanel result={result} />}
                    {bottomTab === "history" && <HistoryPanel />}
                  </div>
                )}
              </div>
            </section>

            {!rightCollapsed && (
              <div className="hidden lg:block">
                <Splitter orientation="vertical" value={rightWidth} min={320} max={960} direction={-1} onChange={setRightWidth} label="Resize artifacts panel" className="h-full" />
              </div>
            )}

            <section
              id={panelIds.output}
              aria-label="Generated artifacts"
              data-panel="output"
              data-active={mobileView === "output"}
              className={`min-h-0 min-w-0 max-lg:flex-1 lg:w-[var(--panel-w)] lg:shrink-0 ${rightCollapsed ? "lg:hidden" : ""}`}
              style={{ "--panel-w": `${rightWidth}px` } as React.CSSProperties}
            >
              <ArtifactViewer result={result} stale={stale} tab={artifactTab} onTabChange={setArtifactTab} onCompile={runCompile} />
            </section>
          </div>
        </>
      )}
    </AppShell>
  );
}
