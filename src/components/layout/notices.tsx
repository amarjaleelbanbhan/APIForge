"use client";

import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";

export function Notices() {
  const { notices, dismissNotice } = useWorkspace();
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-3 right-3 z-50 flex w-[min(360px,calc(100vw-24px))] flex-col gap-2">
      {notices.map((n) => (
        <div key={n.id} className="pointer-events-auto flex items-start gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm shadow-sm">
          <span className={n.kind === "error" ? "text-error-ink" : n.kind === "success" ? "text-success-ink" : "text-muted-strong"} aria-hidden>
            {n.kind === "error" ? <CircleAlert size={16} className="mt-0.5" /> : n.kind === "success" ? <CircleCheck size={16} className="mt-0.5" /> : <Info size={16} className="mt-0.5" />}
          </span>
          <span className="flex-1">
            <span className="sr-only">{n.kind === "error" ? "Error: " : ""}</span>
            {n.message}
          </span>
          <button type="button" onClick={() => dismissNotice(n.id)} aria-label="Dismiss notification" className="text-muted hover:text-fg">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
