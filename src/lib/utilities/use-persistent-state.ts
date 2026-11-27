"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * UI preference stored in localStorage (panel sizes, collapsed panels).
 * Falls back to in-memory state when storage is unavailable.
 */
export function usePersistentState<T>(key: string, initial: T, validate: (v: unknown) => v is T): [T, (v: T | ((p: T) => T)) => void] {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restore preference after mount
        if (validate(parsed)) setValue(parsed);
      }
    } catch {
      /* storage unavailable or corrupt: keep default */
    }
  }, [key, validate]);

  const update = useCallback(
    (v: T | ((p: T) => T)) => {
      setValue((prev) => {
        const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* preference persistence is best effort */
        }
        return next;
      });
    },
    [key],
  );

  return [value, update];
}

export const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
