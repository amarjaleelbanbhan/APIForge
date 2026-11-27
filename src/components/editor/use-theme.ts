"use client";

import { useEffect, useState } from "react";
import { readTheme, type Theme } from "@/lib/theme";

/** Tracks the document's data-theme attribute (set by the theme toggle). */
export function useDocumentTheme(): Theme {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from the DOM after mount
    setTheme(readTheme());
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return theme;
}
