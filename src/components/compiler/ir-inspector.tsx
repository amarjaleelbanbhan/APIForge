"use client";

import { useState } from "react";
import type { CompilationResult } from "@/compiler";
import { DataTree } from "@/components/ui/tree";
import { EmptyState, MethodBadge } from "@/components/ui/misc";

function label(node: Record<string, unknown>) {
  if (typeof node.kind === "string") {
    const extra = node.kind === "ref" ? ` → ${String(node.model)}` : "";
    return <span className="text-accent-ink">{node.kind + extra}</span>;
  }
  if (typeof node.method === "string" && typeof node.path === "string") {
    return (
      <span>
        <span className="text-accent-ink">{node.method.toUpperCase()}</span> {node.path}
      </span>
    );
  }
  if (typeof node.name === "string") return <span className="text-fg">{node.name}</span>;
  return null;
}

/** Normalised intermediate representation consumed by every generator. */
export function IrInspector({ result }: { result: CompilationResult | null }) {
  const [focus, setFocus] = useState("all");
  if (!result) return <EmptyState title="No IR yet">Compile to inspect the intermediate representation.</EmptyState>;
  if (!result.ir) return <EmptyState title="IR was not built">The IR is built only from a contract with no syntax or semantic errors.</EmptyState>;
  const ir = result.ir;
  const endpoint = ir.endpoints.find((e) => e.name === focus);
  const value = focus === "all" ? ir : focus === "models" ? ir.models : endpoint;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-1.5 text-xs">
        <label className="flex items-center gap-1 text-muted-strong">
          Inspect
          <select value={focus} onChange={(e) => setFocus(e.target.value)} className="h-6 rounded-sm border border-line bg-surface px-1 text-xs text-fg">
            <option value="all">Whole document</option>
            <option value="models">Models ({ir.models.length})</option>
            {ir.endpoints.map((e) => (
              <option key={e.name} value={e.name}>
                {e.method.toUpperCase()} {e.path} — {e.name}
              </option>
            ))}
          </select>
        </label>
        {endpoint && <MethodBadge method={endpoint.method} />}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <DataTree value={value} rootLabel={focus === "all" ? "IRDocument" : focus} defaultDepth={focus === "all" ? 2 : 4} labelFor={label} />
      </div>
    </div>
  );
}
