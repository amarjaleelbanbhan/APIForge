"use client";

import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { countBySeverity, DIAGNOSTIC_CODES, type Diagnostic, type Severity } from "@/compiler";
import { EmptyState } from "@/components/ui/misc";

const ICON: Record<Severity, React.ReactNode> = {
  error: <CircleAlert size={14} strokeWidth={2} className="text-error-ink" />,
  warning: <TriangleAlert size={14} strokeWidth={2} className="text-warning-ink" />,
  info: <Info size={14} strokeWidth={2} className="text-muted-strong" />,
};

interface DiagnosticsPanelProps {
  diagnostics: Diagnostic[] | null;
  /** When the diagnostics belong to an outdated compilation. */
  stale: boolean;
  onReveal(d: Diagnostic): void;
}

/** Problems list. Each row with a location navigates the editor to it. */
export function DiagnosticsPanel({ diagnostics, stale, onReveal }: DiagnosticsPanelProps) {
  const [filter, setFilter] = useState<"all" | Severity>("all");
  if (!diagnostics) {
    return <EmptyState title="Not compiled yet">Press Compile (Ctrl/⌘ + Enter) to run the full pipeline and list problems here. Squiggles in the editor come from a live check.</EmptyState>;
  }
  const counts = countBySeverity(diagnostics);
  const shown = filter === "all" ? diagnostics : diagnostics.filter((d) => d.severity === filter);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line px-3 py-1.5 text-xs">
        <span className="flex items-center gap-1" data-testid="error-count">
          <CircleAlert size={13} className="text-error-ink" aria-hidden />
          {counts.errors} {counts.errors === 1 ? "error" : "errors"}
        </span>
        <span className="flex items-center gap-1" data-testid="warning-count">
          <TriangleAlert size={13} className="text-warning-ink" aria-hidden />
          {counts.warnings} {counts.warnings === 1 ? "warning" : "warnings"}
        </span>
        {stale && <span className="text-muted-strong">· from an earlier version of the source</span>}
        <label className="ml-auto flex items-center gap-1 text-muted-strong">
          Show
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="h-6 rounded-sm border border-line bg-surface px-1 text-xs text-fg">
            <option value="all">All</option>
            <option value="error">Errors</option>
            <option value="warning">Warnings</option>
          </select>
        </label>
      </div>
      {diagnostics.length === 0 ? (
        <EmptyState icon={<CircleCheck size={20} className="text-success-ink" />} title="No problems">
          The contract compiled without errors or warnings.
        </EmptyState>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto" aria-label="Compiler diagnostics">
          {shown.map((d, i) => (
            <li key={i} className="border-b border-line last:border-b-0">
              <button
                type="button"
                disabled={!d.location}
                onClick={() => onReveal(d)}
                className="flex w-full items-start gap-2 px-3 py-1.5 text-left hover:bg-surface-2 disabled:cursor-default"
                aria-label={`${d.severity} ${d.code}: ${d.message}${d.location ? `, line ${d.location.start.line}, column ${d.location.start.column}` : ""}`}
              >
                <span className="mt-0.5 shrink-0" aria-hidden>
                  {ICON[d.severity]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-2xs font-medium text-muted-strong">{d.code}</span>
                    <span className="text-sm text-fg">{d.message}</span>
                  </span>
                  {d.context && (
                    <span className="block font-mono text-2xs text-muted-strong">
                      {Object.entries(d.context)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(" · ")}
                    </span>
                  )}
                  {d.explanation && <span className="block whitespace-pre-line text-xs text-muted-strong">{d.explanation}</span>}
                  {d.suggestion && (
                    <span className="block text-xs text-muted-strong">
                      Suggestion: <code className="font-mono text-fg">{d.suggestion}</code>
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-mono text-2xs text-muted-strong">
                  {d.location ? `Ln ${d.location.start.line}, Col ${d.location.start.column}` : DIAGNOSTIC_CODES[d.code].title}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
