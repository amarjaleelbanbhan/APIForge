"use client";

import { Menu, PanelLeft, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { IconButton } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { isBoolean, usePersistentState } from "@/lib/utilities/use-persistent-state";
import { Notices } from "./notices";
import { Brand, Sidebar } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

/**
 * Application frame: sidebar (collapsible on desktop, drawer below 1024px),
 * compact top bar on narrow screens, and the page content.
 */
export function AppShell({ title, children, toolbar }: { title: string; children: ReactNode; toolbar?: ReactNode }) {
  const [collapsed, setCollapsed] = usePersistentState("apiforge.layout.sidebarCollapsed", false, isBoolean);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const { storage, hydrated } = useWorkspace();

  // Close the drawer on navigation.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- route change closes the mobile drawer
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-app text-fg lg:flex-row">
      <a href="#main" className="sr-only-focusable z-50 bg-surface px-3 py-2 text-sm">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      {!collapsed && (
        <aside className="hidden w-[248px] shrink-0 border-r border-line lg:block">
          <Sidebar />
        </aside>
      )}

      {/* Narrow-screen drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[min(300px,85vw)] border-r border-line" aria-label="Navigation drawer">
            <div className="absolute right-2 top-2 z-10">
              <IconButton label="Close navigation" onClick={() => setDrawerOpen(false)}>
                <X size={16} />
              </IconButton>
            </div>
            <Sidebar onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-2 border-b border-line bg-surface px-2">
          <span className="lg:hidden">
            <IconButton label="Open navigation" onClick={() => setDrawerOpen(true)}>
              <Menu size={17} strokeWidth={1.75} />
            </IconButton>
          </span>
          <span className="hidden lg:inline">
            <IconButton label={collapsed ? "Show sidebar" : "Hide sidebar"} pressed={!collapsed} onClick={() => setCollapsed((c) => !c)}>
              <PanelLeft size={16} strokeWidth={1.75} />
            </IconButton>
          </span>
          <span className="lg:hidden">
            <Brand />
          </span>
          <h1 className="sr-only truncate text-sm font-semibold lg:not-sr-only">{title}</h1>
          <div className="ml-auto flex min-w-0 items-center gap-1.5">{toolbar}</div>
          <span className="lg:hidden">
            <ThemeToggle />
          </span>
        </header>
        {hydrated && storage.state !== "ready" && (
          <div role="alert" className="border-b border-line bg-error-soft px-3 py-1.5 text-xs text-fg">
            {storage.message}
          </div>
        )}
        <main id="main" className="flex min-h-0 flex-1 flex-col">
          {children}
        </main>
      </div>
      <Notices />
    </div>
  );
}
