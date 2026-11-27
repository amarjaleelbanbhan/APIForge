"use client";

import { Moon, Sun } from "lucide-react";
import { useDocumentTheme } from "@/components/editor/use-theme";
import { applyTheme } from "@/lib/theme";

export function ThemeToggle({ showLabel = false }: { showLabel?: boolean }) {
  const theme = useDocumentTheme();
  const next = theme === "dark" ? "light" : "dark";
  const action = `Switch to ${next} theme`;
  const current = theme === "dark" ? "Dark theme" : "Light theme";
  return (
    <button
      type="button"
      onClick={() => applyTheme(next)}
      // With a visible label the accessible name must start with that text (WCAG 2.5.3).
      aria-label={showLabel ? `${current}. ${action}` : action}
      title={action}
      data-testid="theme-toggle"
      data-theme-current={theme}
      className="inline-flex h-7 items-center gap-2 rounded-sm px-1.5 text-xs text-muted-strong hover:bg-surface-2 hover:text-fg"
    >
      {theme === "dark" ? <Moon size={15} strokeWidth={1.75} aria-hidden /> : <Sun size={15} strokeWidth={1.75} aria-hidden />}
      {showLabel && <span>{current}</span>}
    </button>
  );
}
