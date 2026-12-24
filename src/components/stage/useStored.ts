"use client";

import { useEffect, useState } from "react";

/** State that survives a reload, on this device only. For parts drawn after the page is ready. */
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? initial : (JSON.parse(saved) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {} // private browsing: it just isn't remembered
  }, [key, value]);
  return [value, setValue] as const;
}
