"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import AskSpeaker from "./AskSpeaker";
import BugHunt from "./BugHunt";
import FindPeople from "./FindPeople";
import Sprint from "./Sprint";
import { solid } from "./ui";

// The game for each kind of card in site.events. A kind without one is a plain card.
const GAMES: Record<string, { Game: ComponentType; invite: string }> = {
  Workshop: { Game: BugHunt, invite: "Spot the bug" },
  Hackathon: { Game: Sprint, invite: "Survive 36 hours" },
  Talks: { Game: AskSpeaker, invite: "Ask a speaker" },
  Community: { Game: FindPeople, invite: "Find your people" },
};

/** The inside of a card: its description, which turns into the game and back. */
export default function PlayCard({ kind, title, children }: { kind: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const play = GAMES[kind];

  // The game covers the card in its own colour, darkened so white text stays readable.
  if (open && play) {
    return (
      <div style={{ background: "inherit" }} className="absolute inset-0 flex flex-col overflow-y-auto p-5 shadow-[inset_0_0_0_100vmax_rgb(0_0_0/0.3)] motion-safe:animate-[game-in_0.35s_ease-out] sm:p-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h3>
          <button type="button" autoFocus onClick={() => setOpen(false)} className="rounded-full bg-white/20 px-3 py-1.5 text-sm hover:bg-white/30">
            ✕ Close
          </button>
        </div>
        <div className="my-auto">
          <play.Game />
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {children}
      {play && (
        <button type="button" onClick={() => setOpen(true)} className={`${solid} mt-5`}>
          ▶ {play.invite}
        </button>
      )}
    </div>
  );
}
