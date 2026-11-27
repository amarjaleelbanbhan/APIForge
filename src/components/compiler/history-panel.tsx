"use client";

import { useWorkspace } from "@/components/providers/workspace-provider";
import { EmptyState, Status } from "@/components/ui/misc";

export function HistoryPanel() {
  const { history } = useWorkspace();
  if (history.length === 0) return <EmptyState title="No compilations this session">Each compile is recorded here until the tab is closed.</EmptyState>;
  return (
    <div className="h-full overflow-auto" tabIndex={0} aria-label="Compilation history">
      <table className="w-full text-xs" aria-label="Compilation history">
        <thead className="sticky top-0 bg-surface">
          <tr className="text-left text-2xs uppercase tracking-wider text-muted-strong">
            <th className="px-3 py-1 font-semibold">Time</th>
            <th className="px-2 py-1 font-semibold">File</th>
            <th className="px-2 py-1 font-semibold">Result</th>
            <th className="px-2 py-1 font-semibold">Problems</th>
            <th className="px-2 py-1 font-semibold">Source hash</th>
            <th className="px-3 py-1 text-right font-semibold">Duration</th>
          </tr>
        </thead>
        <tbody>
          {history.map((h) => (
            <tr key={h.id} className="border-t border-line">
              <td className="px-3 py-1 font-mono">{new Date(h.at).toLocaleTimeString()}</td>
              <td className="px-2 py-1 font-mono">{h.fileName}</td>
              <td className="px-2 py-1">
                <Status kind={h.success ? "passed" : "failed"}>{h.success ? "Succeeded" : "Failed"}</Status>
              </td>
              <td className="px-2 py-1 font-mono">
                {h.errors}E {h.warnings}W
              </td>
              <td className="px-2 py-1 font-mono text-muted-strong">{h.sourceHash}</td>
              <td className="px-3 py-1 text-right font-mono">{h.totalMs.toFixed(1)} ms</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
