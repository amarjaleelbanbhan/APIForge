import type { CompilationResult } from "@/compiler";
import { EmptyState, MethodBadge, Status } from "@/components/ui/misc";

/** Symbol table built by the semantic analyser, plus its verdict. */
export function SemanticPanel({ result }: { result: CompilationResult | null }) {
  if (!result) return <EmptyState title="No analysis yet">Compile to see the symbol table built during semantic analysis.</EmptyState>;
  const stage = result.stages.find((s) => s.id === "semantic");
  if (!result.symbols || !stage || stage.status === "skipped") {
    return <EmptyState title="Semantic analysis did not run">It runs only after lexing and parsing succeed. Fix the problems listed under Problems.</EmptyState>;
  }
  const semanticDiagnostics = result.diagnostics.filter((d) => d.stage === "semantic");
  return (
    <div className="h-full overflow-auto p-3 text-xs" tabIndex={0} aria-label="Semantic analysis results">
      <div className="mb-3 flex items-center gap-3">
        <Status kind={stage.status === "failed" ? "failed" : stage.warningCount ? "warning" : "passed"}>
          {stage.status === "failed" ? `${stage.errorCount} semantic error(s)` : stage.warningCount ? `Valid with ${stage.warningCount} warning(s)` : "No semantic problems"}
        </Status>
        {result.symbols.api && (
          <span className="font-mono text-muted-strong">
            API {result.symbols.api.name} v{result.symbols.api.version}
          </span>
        )}
      </div>
      <h3 className="mb-1 text-2xs font-semibold uppercase tracking-wider text-muted-strong">Endpoints ({result.symbols.endpoints.length})</h3>
      <table className="mb-4 w-full font-mono" aria-label="Endpoint symbols">
        <thead>
          <tr className="text-left text-2xs uppercase tracking-wider text-muted-strong">
            <th className="py-1 pr-2 font-semibold">Name</th>
            <th className="py-1 pr-2 font-semibold">Operation</th>
            <th className="py-1 pr-2 font-semibold">Path params</th>
            <th className="py-1 pr-2 font-semibold">Query</th>
            <th className="py-1 pr-2 font-semibold">Body fields</th>
            <th className="py-1 font-semibold">Responses</th>
          </tr>
        </thead>
        <tbody>
          {result.symbols.endpoints.map((e, i) => (
            <tr key={i} className="border-t border-line">
              <td className="py-1 pr-2">{e.name}</td>
              <td className="py-1 pr-2">
                {e.method && <MethodBadge method={e.method} />} {e.path ?? "—"}
              </td>
              <td className="py-1 pr-2">{e.pathParams.join(", ") || "—"}</td>
              <td className="py-1 pr-2">{e.queryParams.join(", ") || "—"}</td>
              <td className="py-1 pr-2">{e.requestFields}</td>
              <td className="py-1">{e.responses.join(", ") || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="mb-1 text-2xs font-semibold uppercase tracking-wider text-muted-strong">Models ({result.symbols.models.length})</h3>
      {result.symbols.models.length === 0 ? (
        <p className="mb-4 text-muted-strong">No MODEL declarations.</p>
      ) : (
        <table className="mb-4 w-full font-mono" aria-label="Model symbols">
          <thead>
            <tr className="text-left text-2xs uppercase tracking-wider text-muted-strong">
              <th className="py-1 pr-2 font-semibold">Model</th>
              <th className="py-1 pr-2 font-semibold">Fields</th>
              <th className="py-1 pr-2 font-semibold">References</th>
              <th className="py-1 font-semibold">Used by</th>
            </tr>
          </thead>
          <tbody>
            {result.symbols.models.map((m) => (
              <tr key={m.name} className="border-t border-line">
                <td className="py-1 pr-2">{m.name}</td>
                <td className="py-1 pr-2">{m.fieldCount}</td>
                <td className="py-1 pr-2">{m.references.join(", ") || "—"}</td>
                <td className="py-1">{m.referencedBy.join(", ") || "unused"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h3 className="mb-1 text-2xs font-semibold uppercase tracking-wider text-muted-strong">Semantic diagnostics ({semanticDiagnostics.length})</h3>
      <p className="text-muted-strong">Listed with locations under Problems.</p>
    </div>
  );
}
