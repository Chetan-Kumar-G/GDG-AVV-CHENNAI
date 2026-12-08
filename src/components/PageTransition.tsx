import { ViewTransition } from "react";

// Animates page changes with the browser's View Transitions API.
//
// Used as the template.tsx of a route folder. Next remounts a template whenever the page
// directly inside that folder changes, and that remount is what plays the enter/exit
// animation. So a folder whose child pages should animate needs its own template.tsx
// (a one-line re-export of this file). When an outer template already animates, React
// skips the nested ones, so a page never animates twice.
//
// The animations themselves are in globals.css (.page-enter / .page-exit).
export default function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      {children}
    </ViewTransition>
  );
}
