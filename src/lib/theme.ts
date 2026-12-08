"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-key";

// Light / dark theme.
//
// The source of truth is the `dark` class on <html>:
//   - the inline script in app/layout.tsx sets it before the first paint (no white flash),
//   - setTheme() flips it (LampToggle calls it),
//   - CSS follows it through the variables in globals.css,
//   - code that can't use CSS (the 3D seat picker) reads it with useTheme().

export type Theme = "light" | "dark";

export const getTheme = (): Theme =>
  document.documentElement.classList.contains("dark") ? "dark" : "light";

const listeners = new Set<() => void>();

export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode etc.: the theme still applies, it just isn't remembered.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

// Server render has no <html> class to read, so it assumes light; the client corrects it.
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, () => "light");
}
