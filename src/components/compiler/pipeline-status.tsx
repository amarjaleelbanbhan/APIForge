import type { CompilationResult } from "@/compiler";
import { EmptyState, Status } from "@/components/ui/misc";

function ms(v: number) {
  return v < 1 ? `${v.toFixed(2)} ms` : `${v.toFixed(1)} ms`;
}

/** Real stage outcomes from the last compilation; skipped stages are never shown as passed. */
export function PipelineStatus({ result, compact = false }: { result: CompilationResult | null; compact?: boolean }) {
  if (!result) return <EmptyState title="No compilation yet">The pipeline status appears after you compile.</EmptyState>;
  return (
    <div className={compact ? "" : "p-3"}>
      <table className="w-full max-w-xl text-xs" aria-label="Compiler pipeline stages">
        <thead>
          <tr className="text-left text-2xs uppercase tracking-wider text-muted-strong">
            <th className="py-1 pr-3 font-semibold">Stage</th>
            <th className="py-1 pr-3 font-semibold">Status</th>
            <th className="py-1 pr-3 font-semibold">Problems</th>
            <th className="py-1 text-right font-semibold">Time</th>
          </tr>
        </thead>
        <tbody>
          {result.stages.map((s) => (
            <tr key={s.id} className="border-t border-line" data-testid={`stage-${s.id}`} data-status={s.status}>
              <td className="py-1 pr-3 font-mono uppercase">{s.label}</td>
              <td className="py-1 pr-3">
                <Status kind={s.status === "passed" && s.warningCount > 0 ? "warning" : s.status}>
                  {s.status === "passed" ? (s.warningCount > 0 ? "Complete (warnings)" : "Complete") : s.status === "failed" ? "Failed" : "Skipped"}
                </Status>
              </td>
              <td className="py-1 pr-3 font-mono text-muted-strong">
                {s.status === "skipped" ? "—" : `${s.errorCount}E ${s.warningCount}W`}
              </td>
              <td className="py-1 text-right font-mono text-muted-strong">{s.durationMs !== undefined ? ms(s.durationMs) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-2xs text-muted-strong">
        Source hash <span className="font-mono">{result.sourceHash}</span> · total {ms(result.totalMs)} measured with performance.now()
      </p>
    </div>
  );
}
