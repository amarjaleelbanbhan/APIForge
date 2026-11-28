"use client";

import { Loader2, Play } from "lucide-react";
import { useMemo, useState } from "react";
import { runScenarios, type CompilationResult, type ScenarioRunResult } from "@/compiler";
import { Button } from "@/components/ui/button";
import { yieldToPaint } from "@/lib/utilities/yield-to-paint";
import { MethodBadge, Status } from "@/components/ui/misc";

/**
 * Lists generated scenarios. They are only marked passed/failed after the user
 * runs them; results are produced by Ajv against the generated JSON Schema.
 */
export function ScenarioRunner({ result }: { result: CompilationResult }) {
  const artifacts = result.artifacts!;
  const [runs, setRuns] = useState<{ hash: string; results: ScenarioRunResult[]; ms: number } | null>(null);
  const [filter, setFilter] = useState<"all" | "failed">("all");
  const [running, setRunning] = useState(false);
  const current = runs && runs.hash === result.sourceHash ? runs : null;
  const byId = useMemo(() => new Map(current?.results.map((r) => [r.scenario.id, r]) ?? []), [current]);

  const run = async () => {
    setRunning(true);
    // Paint the "Running" state before the synchronous Ajv work (keeps INP low).
    await yieldToPaint();
    try {
      const t = performance.now();
      const results = runScenarios(artifacts.scenarios, artifacts.jsonSchema);
      setRuns({ hash: result.sourceHash, results, ms: performance.now() - t });
    } finally {
      setRunning(false);
    }
  };

  const passed = current?.results.filter((r) => r.passed).length ?? 0;
  const scenarios = artifacts.scenarios.scenarios.filter((s) => filter === "all" || (byId.get(s.id) && !byId.get(s.id)!.passed));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-1.5 text-xs">
        <Button size="sm" variant="primary" icon={running ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />} onClick={() => void run()} disabled={running} data-testid="run-scenarios">
          {running ? "Running" : `Run ${artifacts.scenarios.scenarios.length} scenarios`}
        </Button>
        {current ? (
          <span data-testid="scenario-summary">
            <Status kind={passed === current.results.length ? "passed" : "failed"}>
              Executed: {passed}/{current.results.length} passed in {current.ms.toFixed(1)} ms
            </Status>
          </span>
        ) : (
          <span className="text-muted-strong">Generated, not executed.</span>
        )}
        {current && (
          <label className="ml-auto flex items-center gap-1 text-muted-strong">
            Show
            <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="h-6 rounded-sm border border-line bg-surface px-1 text-xs text-fg">
              <option value="all">All</option>
              <option value="failed">Failed only</option>
            </select>
          </label>
        )}
      </div>
      <ul className="min-h-0 flex-1 overflow-auto" aria-label="Test scenarios" tabIndex={0}>
        {scenarios.map((s) => {
          const r = byId.get(s.id);
          return (
            <li key={s.id} className="border-b border-line px-3 py-1.5 text-xs last:border-b-0">
              <div className="flex flex-wrap items-center gap-2">
                <MethodBadge method={s.method} />
                <span className="font-mono">{s.path}</span>
                <span className="font-mono text-muted-strong">{s.target.kind === "response" ? `response ${s.target.status}` : s.target.kind}</span>
                <span className="ml-auto">
                  {r ? <Status kind={r.passed ? "passed" : "failed"}>{r.passed ? "Pass" : "Fail"}</Status> : <span className="text-muted-strong">expects {s.expect}</span>}
                </span>
              </div>
              <p className="mt-0.5 text-fg">{s.description}</p>
              <p className="font-mono text-2xs text-muted-strong">
                {s.id}
                {s.violation && ` · expects ${s.violation.keyword} at "${s.violation.instancePath || "/"}"`}
              </p>
              {r && !r.passed && (
                <p className="font-mono text-2xs text-error-ink">
                  validator said {r.actual}
                  {r.issues.length > 0 && `: ${r.issues.map((i) => `${i.instancePath || "/"} ${i.message}`).join("; ")}`}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
