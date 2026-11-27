"use client";

import type { CompilationResult, SourceLocation } from "@/compiler";
import { DataTree } from "@/components/ui/tree";
import { EmptyState } from "@/components/ui/misc";

function label(node: Record<string, unknown>) {
  const type = typeof node.type === "string" ? node.type : null;
  if (!type) return null;
  const name = node.name as { name?: string } | string | undefined;
  const nm = typeof name === "string" ? name : name?.name;
  const value = node.value as unknown;
  const extra = nm ?? (typeof value === "string" || typeof value === "number" ? JSON.stringify(value) : (value as { name?: string })?.name);
  return (
    <span>
      <span className="text-accent-ink">{type}</span>
      {extra !== undefined && <span className="text-fg"> {String(extra)}</span>}
    </span>
  );
}

export function AstViewer({ result, onReveal }: { result: CompilationResult | null; onReveal(loc: SourceLocation): void }) {
  if (!result?.ast) return <EmptyState title="No AST yet">Compile to inspect the abstract syntax tree built by the parser.</EmptyState>;
  const parserFailed = result.stages.find((s) => s.id === "parser")?.status === "failed";
  return (
    <div className="h-full overflow-auto p-3">
      {parserFailed && <p className="mb-2 text-xs text-muted-strong">The parser reported errors; this is the partial tree built during error recovery.</p>}
      <DataTree value={result.ast} rootLabel="Program" defaultDepth={3} labelFor={label} onSelect={(n) => onReveal(n.location as SourceLocation)} />
    </div>
  );
}
