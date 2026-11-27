import { CircleAlert, CircleCheck, CircleMinus, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex h-full min-h-32 flex-col items-center justify-center gap-2 px-6 py-8 text-center">
      {icon && <div className="text-muted">{icon}</div>}
      <p className="text-sm font-medium text-fg">{title}</p>
      {children && <div className="max-w-sm text-xs text-muted-strong">{children}</div>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export type StatusKind = "passed" | "failed" | "skipped" | "warning" | "info" | "stale";

const STATUS_STYLE: Record<StatusKind, { cls: string; icon: ReactNode; text: string }> = {
  passed: { cls: "text-success-ink", icon: <CircleCheck size={14} strokeWidth={2} />, text: "Passed" },
  failed: { cls: "text-error-ink", icon: <CircleAlert size={14} strokeWidth={2} />, text: "Failed" },
  skipped: { cls: "text-muted-strong", icon: <CircleMinus size={14} strokeWidth={2} />, text: "Skipped" },
  warning: { cls: "text-warning-ink", icon: <TriangleAlert size={14} strokeWidth={2} />, text: "Warning" },
  info: { cls: "text-muted-strong", icon: <Info size={14} strokeWidth={2} />, text: "Info" },
  stale: { cls: "text-warning-ink", icon: <TriangleAlert size={14} strokeWidth={2} />, text: "Stale" },
};

/** Status shown with icon + text, never color alone. */
export function Status({ kind, children, className = "" }: { kind: StatusKind; children?: ReactNode; className?: string }) {
  const s = STATUS_STYLE[kind];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${className}`}>
      <span className={s.cls} aria-hidden>
        {s.icon}
      </span>
      <span className={kind === "warning" || kind === "stale" ? "text-fg" : s.cls}>{children ?? s.text}</span>
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-line bg-surface-2 px-1 font-mono text-2xs text-muted-strong">{children}</kbd>;
}

export function MethodBadge({ method }: { method: string }) {
  return <span className="inline-block min-w-[52px] rounded-sm border border-line bg-surface-2 px-1 text-center font-mono text-2xs font-medium text-fg">{method.toUpperCase()}</span>;
}
