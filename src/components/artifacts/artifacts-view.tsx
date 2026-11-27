"use client";

import { Loader2, Play } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { ArtifactId } from "@/compiler";
import { AppShell } from "@/components/layout/app-shell";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { EmptyState, Status } from "@/components/ui/misc";
import { ArtifactViewer, tabForArtifact, type ArtifactTab } from "./artifact-viewer";

export function ArtifactsView() {
  const ws = useWorkspace();
  const params = useSearchParams();
  const requested = params.get("artifact") as ArtifactId | null;
  const [tab, setTab] = useState<ArtifactTab>(tabForArtifact(requested) ?? "openapi");
  // Sidebar links change ?artifact= without remounting this page: follow them.
  const [followed, setFollowed] = useState(requested);
  if (followed !== requested) {
    setFollowed(requested);
    const next = tabForArtifact(requested);
    if (next) setTab(next);
  }
  const { activeFile, activeCompilation: result, activeStale: stale, compiling, hydrated } = ws;

  const toolbar = activeFile && (
    <>
      <span className="hidden font-mono text-xs text-muted-strong sm:inline">{activeFile.name}</span>
      <Button size="sm" variant="primary" icon={compiling ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} onClick={() => void ws.compileActive()} disabled={compiling}>
        {stale || !result ? "Compile" : "Recompile"}
      </Button>
    </>
  );

  return (
    <AppShell title="Artifacts" toolbar={toolbar}>
      {!hydrated ? (
        <EmptyState title="Loading workspace…" />
      ) : !activeFile ? (
        <EmptyState title="No contract selected">Open a contract in the workspace first.</EmptyState>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {result && (
            <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-surface px-3 py-1.5 text-xs">
              <Status kind={result.success ? "passed" : "failed"}>{result.success ? "Compiled" : "Compilation failed"}</Status>
              <span className="text-muted-strong">
                {new Date(result.compiledAt).toLocaleTimeString()} · source hash <span className="font-mono">{result.sourceHash}</span>
              </span>
              {stale && <Status kind="stale">The editor has changes that are not reflected below — recompile to update.</Status>}
            </div>
          )}
          <div className="min-h-0 flex-1">
            <ArtifactViewer key={requested === "openapi-json" ? "json" : "yaml"} result={result} stale={stale} tab={tab} onTabChange={setTab} onCompile={() => void ws.compileActive()} initialFormat={requested === "openapi-json" ? "json" : "yaml"} />
          </div>
        </div>
      )}
    </AppShell>
  );
}
